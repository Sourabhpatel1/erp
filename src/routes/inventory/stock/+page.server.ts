import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc, gt } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  productStock,
  products,
  warehouses,
  units,
} from "$lib/server/db/schemas/inventories";
import {
  getStockOverview,
  recordInwardStock,
  recordOutwardStock,
  transferStock,
} from "$lib/server/inventory/stock-service";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [stockSummary, allBatches, orgProducts, orgWarehouses] =
    await Promise.all([
      getStockOverview(orgId),
      db
        .select({
          id: productStock.id,
          productId: productStock.productId,
          productName: products.name,
          productSku: products.sku,
          warehouseId: productStock.warehouseId,
          warehouseName: warehouses.name,
          unitAbbr: units.abbr,
          batchNo: productStock.batchNo,
          manufacturingDate: productStock.manufacturingDate,
          expiryDate: productStock.expiryDate,
          receivedQuantity: productStock.receivedQuantity,
          remainingQuantity: productStock.remainingQuantity,
          unitPrice: productStock.unitPrice,
          createdAt: productStock.createdAt,
        })
        .from(productStock)
        .innerJoin(products, eq(productStock.productId, products.id))
        .innerJoin(warehouses, eq(productStock.warehouseId, warehouses.id))
        .innerJoin(units, eq(products.unitId, units.id))
        .where(
          and(
            eq(products.organizationId, orgId),
            gt(productStock.remainingQuantity, 0),
          ),
        )
        .orderBy(asc(products.name), asc(productStock.createdAt)),
      db
        .select({ id: products.id, name: products.name, sku: products.sku })
        .from(products)
        .where(eq(products.organizationId, orgId))
        .orderBy(asc(products.name)),
      db
        .select({ id: warehouses.id, name: warehouses.name })
        .from(warehouses)
        .where(eq(warehouses.organizationId, orgId))
        .orderBy(asc(warehouses.name)),
    ]);

  return {
    stockSummary,
    batches: allBatches,
    products: orgProducts,
    warehouses: orgWarehouses,
  };
};

export const actions: Actions = {
  adjustStock: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });
    const formData = await request.formData();

    const productId = String(formData.get("productId") || "");
    const warehouseId = String(formData.get("warehouseId") || "");
    const direction = String(formData.get("direction") || "IN") as "IN" | "OUT";
    const quantity = parseInt(String(formData.get("quantity") || "0"), 10);
    const unitPrice = Math.round(parseFloat(String(formData.get("unitPrice") || "0")) * 100);
    const batchNo = String(formData.get("batchNo") || "").trim() || null;
    const notes = String(formData.get("notes") || "").trim() || "Manual stocktake adjustment";

    if (!productId || !warehouseId) {
      return fail(400, { error: "Product and warehouse are required." });
    }
    if (isNaN(quantity) || quantity <= 0) {
      return fail(400, { error: "Adjustment quantity must be greater than zero." });
    }

    try {
      if (direction === "IN") {
        await recordInwardStock({
          organizationId: locals.org.id,
          productId,
          warehouseId,
          quantity,
          unitPrice,
          movementType: "STOCK_ADJUSTMENT",
          batchNo,
          notes,
        });
      } else {
        await recordOutwardStock({
          organizationId: locals.org.id,
          productId,
          warehouseId,
          quantity,
          movementType: "STOCK_ADJUSTMENT",
          notes,
        });
      }

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to adjust stock.";
      return fail(400, { error: message });
    }
  },

  transferStock: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });
    const formData = await request.formData();

    const productId = String(formData.get("productId") || "");
    const fromWarehouseId = String(formData.get("fromWarehouseId") || "");
    const toWarehouseId = String(formData.get("toWarehouseId") || "");
    const quantity = parseInt(String(formData.get("quantity") || "0"), 10);
    const notes = String(formData.get("notes") || "").trim() || null;

    if (!productId || !fromWarehouseId || !toWarehouseId) {
      return fail(400, { error: "Please select product, source warehouse, and target warehouse." });
    }
    if (isNaN(quantity) || quantity <= 0) {
      return fail(400, { error: "Transfer quantity must be greater than zero." });
    }

    try {
      await transferStock({
        organizationId: locals.org.id,
        productId,
        fromWarehouseId,
        toWarehouseId,
        quantity,
        notes,
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to transfer stock.";
      return fail(400, { error: message });
    }
  },
};
