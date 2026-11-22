import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { organizationAddresses, organizations } from "./organizations";
import {
  assetDisposalTypes,
  assetStatuses,
  depreciationFrequencies,
  depreciationMethods,
  depreciationScheduleStatuses,
} from "#lib/validation-schemas/enums.ts";
import { accounts, journals } from "./accounting";
import { timestamps } from "./shared-fields";
import { sql } from "drizzle-orm";
import { warehouses } from "./inventories";
import { purchaseDocLineItems, purchaseDocs } from "./purchase";
import { salesDocLineItems, salesDocs } from "./sales";

export const assetDepreciationRules = snakeCase.table(
  "asset_depreciation_rules",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),

    name: text().notNull(), // e.g., "Plant & Machinery - WDV 15%", "Computers - SLM 33.33%"
    code: text(),
    method: text({ enum: depreciationMethods })
      .notNull()
      .default("WRITTEN_DOWN_VALUE"),
    frequency: text({ enum: depreciationFrequencies })
      .notNull()
      .default("MONTHLY"),

    // Rate in basis points (e.g., 1500 = 15.00% per annum; 0 for NONE)
    depreciationRate: integer().notNull().default(0),
    usefulLifeMonths: integer(), // Optional life in months for SLM/schedule planning
    salvageValuePercent: integer().notNull().default(0), // In bps (e.g., 500 = 5.00% residual/scrap value)

    // Default Ledger Accounts for Automated Depreciation Postings
    assetAccountId: text()
      .notNull()
      .references(() => accounts.id),
    accumulatedDepreciationAccountId: text()
      .notNull()
      .references(() => accounts.id),
    depreciationExpenseAccountId: text()
      .notNull()
      .references(() => accounts.id),

    isActive: integer({ mode: "boolean" }).notNull().default(true),
    description: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_asset_dep_rules_non_negative",
      sql`${table.depreciationRate} >= 0 AND ${table.depreciationRate} <= 10000 AND ${table.salvageValuePercent} >= 0 AND ${table.salvageValuePercent} <= 10000 AND (${table.usefulLifeMonths} IS NULL OR ${table.usefulLifeMonths} > 0)`,
    ),
    unique("unique_dep_rule_name_per_org").on(table.organizationId, table.name),
    index("idx_asset_dep_rules_org_active").on(
      table.organizationId,
      table.isActive,
    ),
  ],
);

export const assets = snakeCase.table(
  "assets",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    parentId: text().references((): AnySQLiteColumn => assets.id),

    // Identification & Location
    assetCode: text().notNull(),
    name: text().notNull(),
    serialNumber: text(),
    warehouseId: text().references(() => warehouses.id),
    locationAddressId: text().references(() => organizationAddresses.id),

    // Purchase / Acquisition Traceability (Monetary amounts in minor units, e.g., paise)
    purchaseDocId: text().references(() => purchaseDocs.id),
    purchaseLineItemId: text().references(() => purchaseDocLineItems.id),
    purchaseJournalId: text().references(() => journals.id),
    purchaseDate: integer({ mode: "timestamp" }).notNull(),
    capitalizedDate: integer({ mode: "timestamp" }).notNull(), // Date put to use / depreciation start
    purchaseCost: integer().notNull(), // Capitalized cost in minor units
    salvageValue: integer().notNull().default(0), // Residual/scrap floor in minor units

    // Depreciation Rule & Overrides
    depreciationRuleId: text()
      .notNull()
      .references(() => assetDepreciationRules.id),
    depreciationMethod: text({ enum: depreciationMethods }), // Optional per-asset override
    depreciationFrequency: text({ enum: depreciationFrequencies }), // Optional per-asset override
    depreciationRate: integer(), // Optional rate override in bps (e.g., 1500 = 15.00%)
    usefulLifeMonths: integer(), // Optional useful life override

    // Ledger Accounts
    assetAccountId: text()
      .notNull()
      .references(() => accounts.id),
    accumulatedDepreciationAccountId: text()
      .notNull()
      .references(() => accounts.id),
    depreciationExpenseAccountId: text()
      .notNull()
      .references(() => accounts.id),

    // Current Book State & Lifecycle
    accumulatedDepreciation: integer().notNull().default(0),
    status: text({ enum: assetStatuses }).notNull().default("DRAFT"),
    disposedAt: integer({ mode: "timestamp" }),
    notes: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_assets_non_negative_amounts",
      sql`${table.purchaseCost} >= 0 AND ${table.salvageValue} >= 0 AND ${table.accumulatedDepreciation} >= 0 AND ${table.salvageValue} <= ${table.purchaseCost}`,
    ),
    check(
      "chk_assets_optional_overrides",
      sql`(${table.depreciationRate} IS NULL OR (${table.depreciationRate} >= 0 AND ${table.depreciationRate} <= 10000)) AND (${table.usefulLifeMonths} IS NULL OR ${table.usefulLifeMonths} > 0)`,
    ),
    unique("unique_asset_code_per_org").on(
      table.organizationId,
      table.assetCode,
    ),
    index("idx_assets_org_status").on(table.organizationId, table.status),
    index("idx_assets_org_rule").on(
      table.organizationId,
      table.depreciationRuleId,
    ),
    index("idx_assets_purchase_doc").on(table.purchaseDocId),
    index("idx_assets_warehouse").on(table.warehouseId),
  ],
);

export const assetDepreciationSchedules = snakeCase.table(
  "asset_depreciation_schedules",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    assetId: text()
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    journalId: text().references(() => journals.id),

    periodStartDate: integer({ mode: "timestamp" }).notNull(),
    periodEndDate: integer({ mode: "timestamp" }).notNull(),
    postingDate: integer({ mode: "timestamp" }).notNull(),

    // Rule & Rate Snapshot Used to Compute This Row
    method: text({ enum: depreciationMethods }).notNull(),
    rateBps: integer().notNull().default(0),

    // Book Value & Depreciation Amounts in Minor Units (paise)
    openingBookValue: integer().notNull(),
    depreciationAmount: integer().notNull(),
    closingBookValue: integer().notNull(),

    status: text({ enum: depreciationScheduleStatuses })
      .notNull()
      .default("PLANNED"),
    postedAt: integer({ mode: "timestamp" }),
    remarks: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_dep_schedule_amounts",
      sql`${table.openingBookValue} >= 0 AND ${table.depreciationAmount} >= 0 AND ${table.closingBookValue} >= 0 AND ${table.periodStartDate} <= ${table.periodEndDate}`,
    ),
    check(
      "chk_dep_schedule_posted_link",
      sql`${table.status} != 'POSTED' OR ${table.journalId} IS NOT NULL`,
    ),
    unique("unique_dep_schedule_asset_period").on(
      table.assetId,
      table.periodStartDate,
      table.periodEndDate,
    ),
    index("idx_dep_schedule_org_status_date").on(
      table.organizationId,
      table.status,
      table.postingDate,
    ),
    index("idx_dep_schedule_asset_date").on(table.assetId, table.postingDate),
    index("idx_dep_schedule_journal").on(table.journalId),
  ],
);

export const assetDisposals = snakeCase.table(
  "asset_disposals",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    assetId: text()
      .notNull()
      .references(() => assets.id),

    disposalType: text({ enum: assetDisposalTypes }).notNull(),
    disposalDate: integer({ mode: "timestamp" }).notNull(),

    // Monetary Values in Minor Units (paise)
    grossCostAtDisposal: integer().notNull(),
    accumulatedDepreciationAtDisposal: integer().notNull(),
    netBookValue: integer().notNull(),
    proceedsAmount: integer().notNull().default(0), // Sale/scrap consideration (0 for pure write-off)
    disposalExpenses: integer().notNull().default(0), // Removal/brokerage costs if tracked separately
    gainOrLossAmount: integer().notNull().default(0), // Signed minor units: positive = gain, negative = loss

    // Ledger & Document Links
    gainOrLossAccountId: text().references(() => accounts.id),
    journalId: text().references(() => journals.id),
    salesDocId: text().references(() => salesDocs.id),
    salesDocLineItemId: text().references(() => salesDocLineItems.id),

    reason: text(),
    remarks: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_asset_disposals_non_negative_components",
      sql`${table.grossCostAtDisposal} >= 0 AND ${table.accumulatedDepreciationAtDisposal} >= 0 AND ${table.netBookValue} >= 0 AND ${table.proceedsAmount} >= 0 AND ${table.disposalExpenses} >= 0`,
    ),
    unique("unique_disposal_per_asset").on(table.assetId),
    index("idx_asset_disposals_org_date").on(
      table.organizationId,
      table.disposalDate,
    ),
    index("idx_asset_disposals_org_type").on(
      table.organizationId,
      table.disposalType,
    ),
    index("idx_asset_disposals_journal").on(table.journalId),
    index("idx_asset_disposals_sales_doc").on(table.salesDocId),
  ],
);
