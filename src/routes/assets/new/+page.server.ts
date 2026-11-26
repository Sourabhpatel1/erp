import { fail, redirect } from "@sveltejs/kit";
import { eq, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { assetDepreciationRules } from "$lib/server/db/schemas/assets";
import { warehouses } from "$lib/server/db/schemas/inventories";
import { createAsset } from "$lib/server/assets/asset-service";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [rules, orgWarehouses] = await Promise.all([
    db
      .select({
        id: assetDepreciationRules.id,
        name: assetDepreciationRules.name,
        method: assetDepreciationRules.method,
        rateBps: assetDepreciationRules.depreciationRate,
      })
      .from(assetDepreciationRules)
      .where(eq(assetDepreciationRules.organizationId, orgId))
      .orderBy(asc(assetDepreciationRules.name)),

    db
      .select({
        id: warehouses.id,
        name: warehouses.name,
      })
      .from(warehouses)
      .where(eq(warehouses.organizationId, orgId))
      .orderBy(asc(warehouses.name)),
  ]);

  return {
    rules,
    warehouses: orgWarehouses,
  };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const assetCode = String(formData.get("assetCode") || "").trim() || undefined;
    const serialNumber = String(formData.get("serialNumber") || "").trim() || null;
    const warehouseId = String(formData.get("warehouseId") || "").trim() || null;
    const depreciationRuleId = String(formData.get("depreciationRuleId") || "");
    const purchaseDateStr = String(formData.get("purchaseDate") || "");
    const capitalizedDateStr = String(formData.get("capitalizedDate") || "");
    const purchaseCostRs = parseFloat(String(formData.get("purchaseCost") || "0"));
    const salvageValueRs = parseFloat(String(formData.get("salvageValue") || "0"));
    const notes = String(formData.get("notes") || "").trim() || null;

    if (!name || !depreciationRuleId || !purchaseDateStr || !capitalizedDateStr) {
      return fail(400, { error: "Please fill in all required asset fields." });
    }

    if (isNaN(purchaseCostRs) || purchaseCostRs <= 0) {
      return fail(400, { error: "Purchase cost must be greater than zero." });
    }

    const purchaseCost = Math.round(purchaseCostRs * 100);
    const salvageValue = Math.round((salvageValueRs || 0) * 100);

    let createdId: string;
    try {
      const asset = await createAsset({
        organizationId: locals.org.id,
        assetCode,
        name,
        serialNumber,
        warehouseId,
        purchaseDate: new Date(purchaseDateStr),
        capitalizedDate: new Date(capitalizedDateStr),
        purchaseCost,
        salvageValue,
        depreciationRuleId,
        notes,
      });
      createdId = asset.id;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to capitalize asset.";
      return fail(400, { error: message });
    }

    throw redirect(303, `/assets/${createdId}`);
  },
};
