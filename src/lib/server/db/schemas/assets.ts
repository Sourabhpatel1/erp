import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import {
  assetDisposalTypes,
  assetStatuses,
  depreciationFrequencies,
  depreciationMethods,
  depreciationScheduleStatuses,
} from "#lib/enums/assets.ts";
import { accounts, journals } from "./accounting";
import { warehouses } from "./inventories";
import { organizationAddresses, organizations } from "./organizations";
import { purchaseDocLineItems, purchaseDocs } from "./purchase";
import { salesDocLineItems, salesDocs } from "./sales";
import { timestamps, uuidText } from "./shared-fields";

export const assetDepreciationRules = snakeCase.table(
  "asset_depreciation_rules",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),

    name: text().notNull(),
    code: text(),
    method: text({ enum: depreciationMethods })
      .notNull()
      .default("WRITTEN_DOWN_VALUE"),
    frequency: text({ enum: depreciationFrequencies })
      .notNull()
      .default("MONTHLY"),

    depreciationRate: integer().notNull().default(0),
    usefulLifeMonths: integer(),
    salvageValuePercent: integer().notNull().default(0),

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
      "chk_asset_dep_rules_bounds",
      sql`${table.depreciationRate} >= 0 AND ${table.depreciationRate} <= 10000 AND ${table.salvageValuePercent} >= 0 AND ${table.salvageValuePercent} <= 10000 AND (${table.usefulLifeMonths} IS NULL OR ${table.usefulLifeMonths} > 0)`,
    ),
    unique("uq_dep_rule_name_per_org").on(table.organizationId, table.name),
    unique("uq_dep_rule_code_per_org").on(table.organizationId, table.code),
    index("idx_asset_dep_rules_org_active").on(
      table.organizationId,
      table.isActive,
    ),
  ],
);

export const assets = snakeCase.table(
  "assets",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    parentId: text().references((): AnySQLiteColumn => assets.id),

    assetCode: text().notNull(),
    name: text().notNull(),
    serialNumber: text(),
    warehouseId: text().references(() => warehouses.id),
    locationAddressId: text().references(() => organizationAddresses.id),

    purchaseDocId: text().references(() => purchaseDocs.id),
    purchaseLineItemId: text().references(() => purchaseDocLineItems.id),
    purchaseJournalId: text().references(() => journals.id),
    purchaseDate: integer({ mode: "timestamp" }).notNull(),
    capitalizedDate: integer({ mode: "timestamp" }).notNull(),
    purchaseCost: integer().notNull(),
    salvageValue: integer().notNull().default(0),

    depreciationRuleId: text()
      .notNull()
      .references(() => assetDepreciationRules.id),
    depreciationMethod: text({ enum: depreciationMethods }),
    depreciationFrequency: text({ enum: depreciationFrequencies }),
    depreciationRate: integer(),
    usefulLifeMonths: integer(),

    assetAccountId: text()
      .notNull()
      .references(() => accounts.id),
    accumulatedDepreciationAccountId: text()
      .notNull()
      .references(() => accounts.id),
    depreciationExpenseAccountId: text()
      .notNull()
      .references(() => accounts.id),

    accumulatedDepreciation: integer().notNull().default(0),
    status: text({ enum: assetStatuses }).notNull().default("DRAFT"),
    disposedAt: integer({ mode: "timestamp" }),
    notes: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_assets_amounts",
      sql`${table.purchaseCost} >= 0 AND ${table.salvageValue} >= 0 AND ${table.accumulatedDepreciation} >= 0 AND ${table.salvageValue} <= ${table.purchaseCost}`,
    ),
    check(
      "chk_assets_overrides",
      sql`(${table.depreciationRate} IS NULL OR (${table.depreciationRate} >= 0 AND ${table.depreciationRate} <= 10000)) AND (${table.usefulLifeMonths} IS NULL OR ${table.usefulLifeMonths} > 0)`,
    ),
    unique("uq_asset_code_per_org").on(table.organizationId, table.assetCode),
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
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    assetId: text()
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    journalId: text().references(() => journals.id),

    periodStartDate: integer({ mode: "timestamp" }).notNull(),
    periodEndDate: integer({ mode: "timestamp" }).notNull(),
    postingDate: integer({ mode: "timestamp" }).notNull(),

    method: text({ enum: depreciationMethods }).notNull(),
    rateBps: integer().notNull().default(0),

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
    unique("uq_dep_schedule_asset_period").on(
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
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    assetId: text()
      .notNull()
      .references(() => assets.id),

    disposalType: text({ enum: assetDisposalTypes }).notNull(),
    disposalDate: integer({ mode: "timestamp" }).notNull(),

    grossCostAtDisposal: integer().notNull(),
    accumulatedDepreciationAtDisposal: integer().notNull(),
    netBookValue: integer().notNull(),
    proceedsAmount: integer().notNull().default(0),
    disposalExpenses: integer().notNull().default(0),
    gainOrLossAmount: integer().notNull().default(0),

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
      "chk_asset_disposals_non_negative",
      sql`${table.grossCostAtDisposal} >= 0 AND ${table.accumulatedDepreciationAtDisposal} >= 0 AND ${table.netBookValue} >= 0 AND ${table.proceedsAmount} >= 0 AND ${table.disposalExpenses} >= 0`,
    ),
    unique("uq_disposal_per_asset").on(table.assetId),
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

export type Asset = typeof assets.$inferSelect;
export type NewAsset = typeof assets.$inferInsert;
export type AssetDepreciationRule = typeof assetDepreciationRules.$inferSelect;
export type NewAssetDepreciationRule = typeof assetDepreciationRules.$inferInsert;
export type AssetDepreciationSchedule = typeof assetDepreciationSchedules.$inferSelect;
export type NewAssetDepreciationSchedule = typeof assetDepreciationSchedules.$inferInsert;
export type AssetDisposal = typeof assetDisposals.$inferSelect;
export type NewAssetDisposal = typeof assetDisposals.$inferInsert;
