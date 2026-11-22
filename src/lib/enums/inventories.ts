export const stockItemTypes = [
  "TRADE_GOODS",
  "RAW_MATERIAL",
  "WORK_IN_PROGRESS",
  "FINISHED_GOOD",
  "CONSUMABLE",
] as const;
export type StockItemType = (typeof stockItemTypes)[number];

export const valuationMethods = ["FIFO", "LIFO", "WEIGHTED_AVERAGE"] as const;
export type ValuationMethod = (typeof valuationMethods)[number];

export const stockMovementDirections = ["IN", "OUT"] as const;
export type StockMovementDirection = (typeof stockMovementDirections)[number];

export const stockMovementTypes = [
  "OPENING_STOCK",
  "PURCHASE",
  "PURCHASE_RETURN",
  "SALE",
  "SALE_RETURN",
  "STOCK_ADJUSTMENT",
  "TRANSFER_IN",
  "TRANSFER_OUT",
] as const;
export type StockMovementType = (typeof stockMovementTypes)[number];
