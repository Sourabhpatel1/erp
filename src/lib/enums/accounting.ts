export const rootAccountTypes = [
  "ASSETS",
  "LIABILITIES",
  "EQUITY",
  "EXPENSES",
  "REVENUES",
] as const;
export type RootAccountType = (typeof rootAccountTypes)[number];

export const accountCategories = {
  ASSETS: [
    "CASH",
    "BANK",
    "RECEIVABLES",
    "INVENTORY",
    "OTHER_CURRENT_ASSETS",
    "FIXED_ASSETS",
    "ACCUMULATED_DEPRECIATION",
    "INTANGIBLE_ASSETS",
    "OTHER_NON_CURRENT_ASSETS",
  ] as const,
  LIABILITIES: [
    "PAYABLES",
    "CURRENT_LIABILITIES",
    "SHORT_TERM_BORROWINGS",
    "LONG_TERM_BORROWINGS",
    "TAX_AND_STATUTORY_LIABILITIES",
    "OTHER_NON_CURRENT_LIABILITIES",
  ] as const,
  EQUITY: ["CAPITAL", "DRAWINGS", "RESERVES_AND_SURPLUS"] as const,
  REVENUES: ["SALES_AND_SERVICES", "SALES_RETURNS", "OTHER_INCOME"] as const,
  EXPENSES: [
    "COST_OF_GOODS_SOLD",
    "DIRECT_EXPENSES",
    "OPERATING_EXPENSES",
    "PURCHASE_RETURNS",
    "DEPRECIATION_AND_AMORTIZATION",
    "FINANCE_COSTS",
    "TAX_EXPENSES",
  ] as const,
} as const;

export type AccountCategory =
  (typeof accountCategories)[RootAccountType][number];

export const allAccountCategories = Object.values(accountCategories).flat() as [
  AccountCategory,
  ...AccountCategory[],
];

export const balanceTypes = ["DEBIT", "CREDIT"] as const;
export type BalanceType = (typeof balanceTypes)[number];

export const entryDirections = ["DEBIT", "CREDIT"] as const;
export type EntryDirection = (typeof entryDirections)[number];

export const cashFlowCategories = [
  "CASH_EQUIVALENT",
  "WORKING_CAPITAL",
  "INVESTING",
  "FINANCING",
  "OPERATING_NON_CASH",
  "OPERATING_TAX",
  "NON_CASH_GAIN_LOSS",
  "EXCLUDED",
] as const;
export type CashFlowCategory = (typeof cashFlowCategories)[number];

export const voucherTypes = [
  "JOURNAL",
  "SALES",
  "PURCHASE",
  "SALES_RETURN",
  "PURCHASE_RETURN",
  "RECEIPT",
  "PAYMENT",
  "CONTRA",
  "ASSET_PURCHASE",
  "ASSET_DISPOSAL",
  "CAPITAL",
  "DRAWINGS",
  "LOAN",
] as const;
export type VoucherType = (typeof voucherTypes)[number];

export const journalStatuses = ["DRAFT", "POSTED", "VOID"] as const;
export type JournalStatus = (typeof journalStatuses)[number];
