import { redirect } from "@sveltejs/kit";
import { eq, desc, and } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  stockMovements,
  products,
  warehouses,
  units,
} from "$lib/server/db/schemas/inventories";
import { journals } from "$lib/server/db/schemas/accounting";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [movements, orgProducts, orgWarehouses] = await Promise.all([
    db
      .select({
        id: stockMovements.id,
        movementDate: stockMovements.movementDate,
        direction: stockMovements.direction,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        unitPrice: stockMovements.unitPrice,
        totalValue: stockMovements.totalValue,
        notes: stockMovements.notes,
        transferId: stockMovements.transferId,
        productId: stockMovements.productId,
        productName: products.name,
        productSku: products.sku,
        unitAbbr: units.abbr,
        warehouseId: stockMovements.warehouseId,
        warehouseName: warehouses.name,
        journalId: stockMovements.journalId,
        journalNumber: journals.number,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id))
      .innerJoin(warehouses, eq(stockMovements.warehouseId, warehouses.id))
      .innerJoin(units, eq(products.unitId, units.id))
      .leftJoin(journals, eq(stockMovements.journalId, journals.id))
      .where(eq(stockMovements.organizationId, orgId))
      .orderBy(desc(stockMovements.movementDate), desc(stockMovements.createdAt))
      .limit(200),

    db
      .select({ id: products.id, name: products.name, sku: products.sku })
      .from(products)
      .where(eq(products.organizationId, orgId)),

    db
      .select({ id: warehouses.id, name: warehouses.name })
      .from(warehouses)
      .where(eq(warehouses.organizationId, orgId)),
  ]);

  return {
    movements,
    products: orgProducts,
    warehouses: orgWarehouses,
  };
};
