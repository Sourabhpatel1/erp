import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { taxes, taxComponents } from "$lib/server/db/schemas/taxes";
import { accounts } from "$lib/server/db/schemas/accounting";
import { taxComponentTypes, type TaxComponentType } from "$lib/enums/taxes";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  // Query taxes for active org
  const orgTaxes = await db
    .select()
    .from(taxes)
    .where(eq(taxes.organizationId, orgId))
    .orderBy(asc(taxes.rateBps));

  // Query all components
  const allComponents = await db
    .select()
    .from(taxComponents)
    .orderBy(asc(taxComponents.sortOrder));

  // Query COA accounts for tax linking
  const orgAccounts = await db
    .select({
      id: accounts.id,
      name: accounts.name,
      code: accounts.code,
      type: accounts.type,
      subType: accounts.subType,
    })
    .from(accounts)
    .where(and(eq(accounts.organizationId, orgId), eq(accounts.isGroup, false)))
    .orderBy(asc(accounts.code), asc(accounts.name));

  // Combine components into their parent tax object
  const taxesWithComponents = orgTaxes.map((tax) => {
    const components = allComponents.filter((c) => c.taxId === tax.id);
    return {
      ...tax,
      components,
    };
  });

  return {
    taxes: taxesWithComponents,
    accounts: orgAccounts,
    taxComponentTypes,
  };
};

export const actions: Actions = {
  createTax: async ({ request, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const ratePercent = parseFloat(String(formData.get("ratePercent") || "0"));
    const isCompound = formData.get("isCompound") === "on";

    if (!name || name.length < 2) {
      return fail(400, { error: "Tax name is required." });
    }

    if (isNaN(ratePercent) || ratePercent < 0 || ratePercent > 100) {
      return fail(400, { error: "Tax rate must be between 0% and 100%." });
    }

    const rateBps = Math.round(ratePercent * 100);

    try {
      const [newTax] = await db
        .insert(taxes)
        .values({
          organizationId: locals.org.id,
          name,
          code,
          rateBps,
          isCompound,
          isActive: true,
        })
        .returning();

      // Read optional components if defined
      const comp1Name = String(formData.get("comp1Name") || "").trim();
      const comp1Type = String(formData.get("comp1Type") || "") as TaxComponentType;
      const comp1RatePercent = parseFloat(String(formData.get("comp1RatePercent") || "0"));
      const comp1AccountId = String(formData.get("comp1AccountId") || "").trim() || null;

      if (comp1Name && comp1Type && !isNaN(comp1RatePercent)) {
        await db.insert(taxComponents).values({
          taxId: newTax.id,
          name: comp1Name,
          componentType: comp1Type,
          rateBps: Math.round(comp1RatePercent * 100),
          accountId: comp1AccountId,
          sortOrder: 1,
        });
      }

      const comp2Name = String(formData.get("comp2Name") || "").trim();
      const comp2Type = String(formData.get("comp2Type") || "") as TaxComponentType;
      const comp2RatePercent = parseFloat(String(formData.get("comp2RatePercent") || "0"));
      const comp2AccountId = String(formData.get("comp2AccountId") || "").trim() || null;

      if (comp2Name && comp2Type && !isNaN(comp2RatePercent)) {
        await db.insert(taxComponents).values({
          taxId: newTax.id,
          name: comp2Name,
          componentType: comp2Type,
          rateBps: Math.round(comp2RatePercent * 100),
          accountId: comp2AccountId,
          sortOrder: 2,
        });
      }

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create tax master.";
      return fail(500, { error: message });
    }
  },

  deleteTax: async ({ request, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const taxId = String(formData.get("taxId") || "");

    if (!taxId) {
      return fail(400, { error: "Tax ID is required." });
    }

    await db
      .delete(taxes)
      .where(and(eq(taxes.id, taxId), eq(taxes.organizationId, locals.org.id)));

    return { success: true };
  },

  updateTax: async ({ request, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const taxId = String(formData.get("taxId") || "").trim();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const ratePercent = parseFloat(String(formData.get("ratePercent") || "0"));
    const isActive = formData.get("isActive") !== "false";
    const rawComponentsJson = String(formData.get("componentsJson") || "[]");

    if (!taxId) return fail(400, { error: "Tax ID is required." });
    if (!name || name.length < 2) return fail(400, { error: "Tax name is required." });
    if (isNaN(ratePercent) || ratePercent < 0 || ratePercent > 100) {
      return fail(400, { error: "Tax rate must be between 0% and 100%." });
    }

    let parsedComponents: {
      name: string;
      componentType: TaxComponentType;
      ratePercent: number;
      accountId?: string | null;
    }[] = [];

    try {
      parsedComponents = JSON.parse(rawComponentsJson);
    } catch {
      return fail(400, { error: "Invalid tax components payload." });
    }

    try {
      const [existing] = await db
        .select()
        .from(taxes)
        .where(and(eq(taxes.id, taxId), eq(taxes.organizationId, locals.org.id)))
        .limit(1);

      if (!existing) return fail(404, { error: "Tax master not found." });

      await db
        .update(taxes)
        .set({
          name,
          code,
          rateBps: Math.round(ratePercent * 100),
          isActive,
        })
        .where(eq(taxes.id, taxId));

      await db.delete(taxComponents).where(eq(taxComponents.taxId, taxId));

      const validComps = parsedComponents.filter((c) => c.name?.trim() && c.componentType);
      if (validComps.length > 0) {
        await db.insert(taxComponents).values(
          validComps.map((c, idx) => ({
            taxId,
            name: c.name.trim(),
            componentType: c.componentType,
            rateBps: Math.round((Number(c.ratePercent) || 0) * 100),
            accountId: c.accountId || null,
            sortOrder: idx + 1,
          })),
        );
      }

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update tax master.";
      return fail(500, { error: message });
    }
  },
};
