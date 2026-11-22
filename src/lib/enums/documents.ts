export const purchaseAndSaleDocTypes = [
  "QUOTATION",
  "ORDER",
  "INVOICE",
  "RETURN",
] as const;
export type PurchaseAndSaleDocType = (typeof purchaseAndSaleDocTypes)[number];

export const docWorkflowStatuses = [
  "DRAFT",
  "POSTED",
  "CANCELLED",
  "VOID",
] as const;
export type DocWorkflowStatus = (typeof docWorkflowStatuses)[number];
