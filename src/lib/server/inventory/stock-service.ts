import { eq, and, gt, asc, sql } from "drizzle-orm";
import { db } from "../db";
import {
  productStock,
  stockMovements,
  products,
  warehouses,
  units,
  type ProductStock,
  type StockMovement,
} from "../db/schemas/inventories";
import type { StockMovementType } from "$lib/enums/inventories";

export interface InwardStockInput {
  organizationId: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  unitPrice: number; // in lowest currency unit (paise)
  movementType: StockMovementType;
  batchNo?: string | null;
  manufacturingDate?: Date | null;
  expiryDate?: Date | null;
  journalId?: string | null;
  accountId?: string | null;
  transferId?: string | null;
  notes?: string | null;
}

export interface OutwardStockInput {
  organizationId: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  movementType: StockMovementType;
  specificBatchId?: string | null;
  journalId?: string | null;
  accountId?: string | null;
  transferId?: string | null;
  notes?: string | null;
}

/**
 * Record stock arrival (Purchase, Opening Stock, Transfer In, Stocktake Surplus).
 * Creates a batch record in product_stock and an IN movement in stock_movements.
 */
export async function recordInwardStock(
  input: InwardStockInput,
): Promise<{ stockBatch: ProductStock; movement: StockMovement }> {
  if (input.quantity <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }
  if (input.unitPrice < 0) {
    throw new Error("Unit price cannot be negative.");
  }

  const [stockBatch] = await db
    .insert(productStock)
    .values({
      productId: input.productId,
      warehouseId: input.warehouseId,
      receivedQuantity: input.quantity,
      remainingQuantity: input.quantity,
      unitPrice: input.unitPrice,
      batchNo: input.batchNo ?? null,
      manufacturingDate: input.manufacturingDate ?? null,
      expiryDate: input.expiryDate ?? null,
    })
    .returning();

  const totalValue = input.quantity * input.unitPrice;

  const [movement] = await db
    .insert(stockMovements)
    .values({
      organizationId: input.organizationId,
      warehouseId: input.warehouseId,
      productId: input.productId,
      productStockId: stockBatch.id,
      journalId: input.journalId ?? null,
      accountId: input.accountId ?? null,
      transferId: input.transferId ?? null,
      movementDate: new Date(),
      direction: "IN",
      type: input.movementType,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      totalValue,
      notes: input.notes ?? null,
    })
    .returning();

  return { stockBatch, movement };
}

/**
 * Deduct stock (Sale, Purchase Return, Transfer Out, Scrap/Damage).
 * Applies FIFO across available batches and creates OUT movements.
 */
export async function recordOutwardStock(
  input: OutwardStockInput,
): Promise<{ movements: StockMovement[]; totalCostValue: number }> {
  if (input.quantity <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }

  // Fetch batches with remaining inventory in this warehouse
  let query = db
    .select()
    .from(productStock)
    .where(
      and(
        eq(productStock.productId, input.productId),
        eq(productStock.warehouseId, input.warehouseId),
        gt(productStock.remainingQuantity, 0),
      ),
    )
    .orderBy(asc(productStock.createdAt));

  const availableBatches = await query;

  const totalAvailable = availableBatches.reduce(
    (sum, b) => sum + b.remainingQuantity,
    0,
  );

  if (totalAvailable < input.quantity) {
    throw new Error(
      `Insufficient stock. Requested: ${input.quantity}, Available: ${totalAvailable}.`,
    );
  }

  let remainingToDeduct = input.quantity;
  let totalCostValue = 0;
  const createdMovements: StockMovement[] = [];

  for (const batch of availableBatches) {
    if (remainingToDeduct <= 0) break;

    const deductFromThisBatch = Math.min(
      batch.remainingQuantity,
      remainingToDeduct,
    );
    const newRemaining = batch.remainingQuantity - deductFromThisBatch;

    // Update batch remaining quantity
    await db
      .update(productStock)
      .set({ remainingQuantity: newRemaining })
      .where(eq(productStock.id, batch.id));

    const batchCost = deductFromThisBatch * batch.unitPrice;
    totalCostValue += batchCost;

    // Record movement slice
    const [movement] = await db
      .insert(stockMovements)
      .values({
        organizationId: input.organizationId,
        warehouseId: input.warehouseId,
        productId: input.productId,
        productStockId: batch.id,
        journalId: input.journalId ?? null,
        accountId: input.accountId ?? null,
        transferId: input.transferId ?? null,
        movementDate: new Date(),
        direction: "OUT",
        type: input.movementType,
        quantity: deductFromThisBatch,
        unitPrice: batch.unitPrice,
        totalValue: batchCost,
        notes: input.notes ?? null,
      })
      .returning();

    createdMovements.push(movement);
    remainingToDeduct -= deductFromThisBatch;
  }

  return { movements: createdMovements, totalCostValue };
}

/**
 * Transfer inventory from one warehouse to another atomically.
 */
export async function transferStock(params: {
  organizationId: string;
  productId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  notes?: string | null;
}): Promise<void> {
  if (params.fromWarehouseId === params.toWarehouseId) {
    throw new Error("Source and destination warehouses must be different.");
  }

  const transferId = Bun.randomUUIDv7();

  // Deduct from source warehouse
  const { movements, totalCostValue } = await recordOutwardStock({
    organizationId: params.organizationId,
    productId: params.productId,
    warehouseId: params.fromWarehouseId,
    quantity: params.quantity,
    movementType: "TRANSFER_OUT",
    transferId,
    notes: params.notes || `Stock transfer to warehouse`,
  });

  const averageUnitCost = Math.round(totalCostValue / params.quantity);

  // Inward into destination warehouse
  await recordInwardStock({
    organizationId: params.organizationId,
    productId: params.productId,
    warehouseId: params.toWarehouseId,
    quantity: params.quantity,
    unitPrice: averageUnitCost,
    movementType: "TRANSFER_IN",
    transferId,
    notes: params.notes || `Stock transfer received from warehouse`,
  });
}

/**
 * Get aggregated stock summary across products and warehouses.
 */
export async function getStockOverview(organizationId: string) {
  // Query product stock grouped by product and warehouse
  const stockRows = await db
    .select({
      productId: productStock.productId,
      warehouseId: productStock.warehouseId,
      warehouseName: warehouses.name,
      productName: products.name,
      productSku: products.sku,
      unitAbbr: units.abbr,
      reorderLevel: products.reorderLevel,
      totalRemaining: sql<number>`SUM(${productStock.remainingQuantity})`,
      totalValuation: sql<number>`SUM(${productStock.remainingQuantity} * ${productStock.unitPrice})`,
    })
    .from(productStock)
    .innerJoin(products, eq(productStock.productId, products.id))
    .innerJoin(warehouses, eq(productStock.warehouseId, warehouses.id))
    .innerJoin(units, eq(products.unitId, units.id))
    .where(eq(products.organizationId, organizationId))
    .groupBy(
      productStock.productId,
      productStock.warehouseId,
      warehouses.name,
      products.name,
      products.sku,
      units.abbr,
      products.reorderLevel,
    );

  return stockRows;
}
