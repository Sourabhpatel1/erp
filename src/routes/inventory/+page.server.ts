import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  products,
  services,
  warehouses,
  units,
} from "$lib/server/db/schemas/inventories";
import { taxes } from "$lib/server/db/schemas/taxes";
import { accounts } from "$lib/server/db/schemas/accounting";
import {
  stockItemTypes,
  valuationMethods,
  type StockItemType,
  type ValuationMethod,
} from "$lib/enums/inventories";
import { indiaStates, type StateName, type DistrictName } from "$lib/validation-schemas/states";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [
    orgProducts,
    orgServices,
    orgWarehouses,
    orgUnits,
    orgTaxes,
    orgAccounts,
  ] = await Promise.all([
    db.select().from(products).where(eq(products.organizationId, orgId)).orderBy(asc(products.name)),
    db.select().from(services).where(eq(services.organizationId, orgId)).orderBy(asc(services.name)),
    db.select().from(warehouses).where(eq(warehouses.organizationId, orgId)).orderBy(asc(warehouses.name)),
    db.select().from(units).where(eq(units.organizationId, orgId)).orderBy(asc(units.name)),
    db.select().from(taxes).where(eq(taxes.organizationId, orgId)).orderBy(asc(taxes.name)),
    db
      .select({
        id: accounts.id,
        name: accounts.name,
        code: accounts.code,
        type: accounts.type,
        subType: accounts.subType,
      })
      .from(accounts)
      .where(and(eq(accounts.organizationId, orgId), eq(accounts.isGroup, false)))
      .orderBy(asc(accounts.name)),
  ]);

  return {
    products: orgProducts,
    services: orgServices,
    warehouses: orgWarehouses,
    units: orgUnits,
    taxes: orgTaxes,
    accounts: orgAccounts,
    stockItemTypes,
    valuationMethods,
    indiaStates,
  };
};

export const actions: Actions = {
  createProduct: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();

    const name = String(formData.get("name") || "").trim();
    const sku = String(formData.get("sku") || "").trim() || null;
    const hsnCode = String(formData.get("hsnCode") || "").trim() || null;
    const type = String(formData.get("type") || "TRADE_GOODS") as StockItemType;
    const valuationMethod = String(formData.get("valuationMethod") || "FIFO") as ValuationMethod;
    const unitId = String(formData.get("unitId") || "").trim();
    const reorderLevel = parseInt(String(formData.get("reorderLevel") || "0"), 10);
    const description = String(formData.get("description") || "").trim() || null;

    let inventoryAccountId = String(formData.get("inventoryAccountId") || "").trim() || null;
    let costAccountId = String(formData.get("costAccountId") || "").trim() || null;
    const purchaseTaxId = String(formData.get("purchaseTaxId") || "").trim() || null;
    const salesTaxId = String(formData.get("salesTaxId") || "").trim() || null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Product name is required." });
    }

    if (!unitId) {
      return fail(400, { error: "Measurement unit is required." });
    }

    // Auto-detect default inventory and cost accounts if not chosen
    if (!inventoryAccountId) {
      const defaultInv = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.subType, "INVENTORY")))
        .limit(1);
      if (defaultInv.length > 0) inventoryAccountId = defaultInv[0].id;
      else return fail(400, { error: "Please select an Inventory Asset ledger account." });
    }

    if (!costAccountId) {
      const defaultCost = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.subType, "COST_OF_GOODS_SOLD")))
        .limit(1);
      if (defaultCost.length > 0) costAccountId = defaultCost[0].id;
      else return fail(400, { error: "Please select a Cost of Goods Sold (COGS) ledger account." });
    }

    try {
      await db.insert(products).values({
        organizationId: locals.org.id,
        name,
        sku,
        hsnCode,
        type,
        valuationMethod,
        unitId,
        reorderLevel: isNaN(reorderLevel) || reorderLevel < 0 ? 0 : reorderLevel,
        inventoryAccountId,
        costAccountId,
        purchaseTaxId,
        salesTaxId,
        description,
        isActive: true,
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create product.";
      return fail(500, { error: message });
    }
  },

  createService: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();

    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const sacCode = String(formData.get("sacCode") || "").trim() || null;
    const unitId = String(formData.get("unitId") || "").trim();
    const description = String(formData.get("description") || "").trim() || null;

    let costAccountId = String(formData.get("costAccountId") || "").trim() || null;
    const purchaseTaxId = String(formData.get("purchaseTaxId") || "").trim() || null;
    const salesTaxId = String(formData.get("salesTaxId") || "").trim() || null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Service name is required." });
    }

    if (!unitId) {
      return fail(400, { error: "Billing unit is required." });
    }

    if (!costAccountId) {
      const defaultCost = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.type, "EXPENSES")))
        .limit(1);
      if (defaultCost.length > 0) costAccountId = defaultCost[0].id;
      else return fail(400, { error: "Please select an Expense ledger account for this service." });
    }

    try {
      await db.insert(services).values({
        organizationId: locals.org.id,
        name,
        code,
        sacCode,
        unitId,
        costAccountId,
        purchaseTaxId,
        salesTaxId,
        description,
        isActive: true,
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create service.";
      return fail(500, { error: message });
    }
  },

  createWarehouse: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();

    const name = String(formData.get("name") || "").trim();
    const location = String(formData.get("location") || "").trim() || null;
    const state = String(formData.get("state") || "") as StateName;
    const district = String(formData.get("district") || "") as DistrictName;
    const postalCode = String(formData.get("postalCode") || "").trim();

    if (!name) return fail(400, { error: "Warehouse name is required." });
    if (!postalCode) return fail(400, { error: "PIN code is required." });

    try {
      await db.insert(warehouses).values({
        organizationId: locals.org.id,
        name,
        location,
        state,
        district,
        postalCode,
        isActive: true,
      });
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create warehouse.";
      return fail(500, { error: message });
    }
  },

  createUnit: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();

    const name = String(formData.get("name") || "").trim();
    const abbr = String(formData.get("abbr") || "").trim().toLowerCase();

    if (!name || !abbr) return fail(400, { error: "Unit name and abbreviation are required." });

    try {
      await db.insert(units).values({
        organizationId: locals.org.id,
        name,
        abbr,
      });
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create unit.";
      return fail(500, { error: message });
    }
  },

  deleteProduct: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    await db.delete(products).where(and(eq(products.id, id), eq(products.organizationId, locals.org.id)));
    return { success: true };
  },

  deleteService: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    await db.delete(services).where(and(eq(services.id, id), eq(services.organizationId, locals.org.id)));
    return { success: true };
  },

  updateProduct: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "").trim();
    const name = String(formData.get("name") || "").trim();
    const sku = String(formData.get("sku") || "").trim() || null;
    const hsnCode = String(formData.get("hsnCode") || "").trim() || null;
    const type = String(formData.get("type") || "TRADE_GOODS") as StockItemType;
    const valuationMethod = String(formData.get("valuationMethod") || "FIFO") as ValuationMethod;
    const unitId = String(formData.get("unitId") || "").trim();
    const reorderLevel = parseInt(String(formData.get("reorderLevel") || "0"), 10);
    const description = String(formData.get("description") || "").trim() || null;
    const isActive = formData.get("isActive") !== "false";

    if (!id) return fail(400, { error: "Product ID is required." });
    if (!name || name.length < 2) return fail(400, { error: "Product name is required." });
    if (!unitId) return fail(400, { error: "Measurement unit is required." });

    try {
      await db
        .update(products)
        .set({
          name,
          sku,
          hsnCode,
          type,
          valuationMethod,
          unitId,
          reorderLevel: isNaN(reorderLevel) || reorderLevel < 0 ? 0 : reorderLevel,
          description,
          isActive,
        })
        .where(and(eq(products.id, id), eq(products.organizationId, locals.org.id)));
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update product.";
      return fail(500, { error: message });
    }
  },

  updateService: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "").trim();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const sacCode = String(formData.get("sacCode") || "").trim() || null;
    const unitId = String(formData.get("unitId") || "").trim();
    const description = String(formData.get("description") || "").trim() || null;
    const isActive = formData.get("isActive") !== "false";

    if (!id) return fail(400, { error: "Service ID is required." });
    if (!name || name.length < 2) return fail(400, { error: "Service name is required." });
    if (!unitId) return fail(400, { error: "Billing unit is required." });

    try {
      await db
        .update(services)
        .set({
          name,
          code,
          sacCode,
          unitId,
          description,
          isActive,
        })
        .where(and(eq(services.id, id), eq(services.organizationId, locals.org.id)));
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update service.";
      return fail(500, { error: message });
    }
  },

  updateWarehouse: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "").trim();
    const name = String(formData.get("name") || "").trim();
    const location = String(formData.get("location") || "").trim() || null;
    const state = String(formData.get("state") || "") as StateName;
    const district = String(formData.get("district") || "") as DistrictName;
    const postalCode = String(formData.get("postalCode") || "").trim();
    const isActive = formData.get("isActive") !== "false";

    if (!id) return fail(400, { error: "Warehouse ID is required." });
    if (!name) return fail(400, { error: "Warehouse name is required." });
    if (!postalCode) return fail(400, { error: "PIN code is required." });

    try {
      await db
        .update(warehouses)
        .set({
          name,
          location,
          state,
          district,
          postalCode,
          isActive,
        })
        .where(and(eq(warehouses.id, id), eq(warehouses.organizationId, locals.org.id)));
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update warehouse.";
      return fail(500, { error: message });
    }
  },

  updateUnit: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "").trim();
    const name = String(formData.get("name") || "").trim();
    const abbr = String(formData.get("abbr") || "").trim().toLowerCase();

    if (!id) return fail(400, { error: "Unit ID is required." });
    if (!name || !abbr) return fail(400, { error: "Unit name and abbreviation are required." });

    try {
      await db
        .update(units)
        .set({ name, abbr })
        .where(and(eq(units.id, id), eq(units.organizationId, locals.org.id)));
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update unit.";
      return fail(500, { error: message });
    }
  },
};
