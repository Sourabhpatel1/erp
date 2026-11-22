export const organizationTypes = [
  "PROPRIETORSHIP",
  "PARTNERSHIP",
  "LIMITED_LIABILITY_PARTNERSHIP",
  "ONE_PERSON_COMPANY",
  "PRIVATE_LIMITED_COMPANY",
  "PUBLIC_LIMITED_COMPANY",
  "NON_PROFIT_ORGANIZATION",
  "REGISTERD_TRUST",
  "REGISTERD_SOCIETY",
  "OTHER_COMMERCIAL_ORGANIZATION",
] as const;

export const salutations = ["Mr.", "Ms.", "Dr.", "Prof."] as const;
export const balanceTypes = ["DEBIT", "CREDIT"] as const;
export const entryDirections = ["DEBIT", "CREDIT"] as const;
export const journalStatuses = ["DRAFT", "POSTED", "VOID"] as const;

export const permission_modules = [
  "accounts",
  "journal_vouchers",
  "taxes",
  "products",
  "warehouses",
  "stock_accounting",
  "vendors",
  "customers",
  "purchase_quotations",
  "purchase_orders",
  "purchase_invoices",
  "purchase_returns",
  "sales_quotations",
  "sales_orders",
  "sales_invoices",
  "sales_returns",
  "assets",
  "employees",
  "payroll",
  "stock_reports",
  "financial_reports",
] as const;

export const rootAccountTypes = [
  "ASSETS",
  "LIABILITIES",
  "EQUITY",
  "EXPENSES",
  "REVENUES",
] as const;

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

export const stockItemTypes = [
  "TRADE_GOODS",
  "RAW_MATERIAL",
  "WORK_IN_PROGRESS",
  "FINISHED_GOOD",
  "CONSUMABLE",
] as const;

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

export const stockMovementDirections = ["IN", "OUT"] as const;

export const valuationMethods = ["FIFO", "LIFO", "WEIGHTED_AVERAGE"] as const;

export const taxComponentTypes = [
  "CGST",
  "SGST",
  "UTGST",
  "IGST",
  "CESS",
  "OTHER",
] as const;

export const partyTypes = ["CUSTOMER", "VENDOR", "BOTH"] as const;

export type AccountType = keyof typeof accountCategories;
export type AccountCategory = (typeof accountCategories)[AccountType][number];

export const purchaseAndSaleDocTypes = [
  "QUOTATION",
  "ORDER",
  "INVOICE",
  "RETURN",
] as const;

export const docWorkflowStatuses = [
  "DRAFT",
  "POSTED",
  "CANCELLED",
  "VOID",
] as const;

export const depreciationMethods = [
  "STRAIGHT_LINE", // SLM / Straight-Line Depreciation
  "WRITTEN_DOWN_VALUE", // WDV / Declining Balance (common under Indian Companies Act / Income Tax rules)
  "NONE", // Non-depreciable assets (e.g., land or assets put on hold)
] as const;

export const depreciationFrequencies = [
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
] as const;

export const assetStatuses = [
  "DRAFT",
  "ACTIVE",
  "FULLY_DEPRECIATED",
  "DISPOSED",
  "RETIRED",
] as const;

export const depreciationScheduleStatuses = [
  "PLANNED",
  "POSTED",
  "SKIPPED",
  "VOID",
] as const;

export const assetDisposalTypes = [
  "SALE",
  "SCRAP",
  "WRITE_OFF",
  "THEFT_OR_LOSS",
  "DONATION",
] as const;

export const allAccountCategories = Object.values(accountCategories).flat() as [
  AccountCategory,
  ...AccountCategory[],
];

export const employmentStatuses = [
  "ACTIVE",
  "ON_NOTICE",
  "SUSPENDED",
  "TERMINATED",
  "RESIGNED",
] as const;

export const employmentTypes = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
  "CONSULTANT",
] as const;

export const payFrequencies = ["MONTHLY", "BIWEEKLY", "WEEKLY"] as const;

export const salaryComponentTypes = [
  "EARNING",
  "DEDUCTION",
  "EMPLOYER_CONTRIBUTION",
] as const;

export const calculationTypes = [
  "FIXED", // Fixed amount in minor currency units (e.g., paise)
  "PERCENT_OF_BASIC", // Percentage (in bps, e.g., 4000 = 40.00%) of Basic pay
  "PERCENT_OF_GROSS", // Percentage (in bps) of Gross earnings
] as const;

export const payrollRunStatuses = [
  "DRAFT",
  "APPROVED",
  "POSTED",
  "VOID",
] as const;

export const payslipStatuses = ["DRAFT", "APPROVED", "PAID", "VOID"] as const;
