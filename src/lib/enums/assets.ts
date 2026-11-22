export const depreciationMethods = [
  "STRAIGHT_LINE",
  "WRITTEN_DOWN_VALUE",
  "NONE",
] as const;
export type DepreciationMethod = (typeof depreciationMethods)[number];

export const depreciationFrequencies = [
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
] as const;
export type DepreciationFrequency = (typeof depreciationFrequencies)[number];

export const assetStatuses = [
  "DRAFT",
  "ACTIVE",
  "FULLY_DEPRECIATED",
  "DISPOSED",
  "RETIRED",
] as const;
export type AssetStatus = (typeof assetStatuses)[number];

export const depreciationScheduleStatuses = [
  "PLANNED",
  "POSTED",
  "SKIPPED",
  "VOID",
] as const;
export type DepreciationScheduleStatus =
  (typeof depreciationScheduleStatuses)[number];

export const assetDisposalTypes = [
  "SALE",
  "SCRAP",
  "WRITE_OFF",
  "THEFT_OR_LOSS",
  "DONATION",
] as const;
export type AssetDisposalType = (typeof assetDisposalTypes)[number];
