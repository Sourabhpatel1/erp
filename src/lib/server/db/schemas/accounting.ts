import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { organizations } from "./organizations";
import {
  allAccountCategories,
  balanceTypes,
  cashFlowCategories,
  rootAccountTypes,
  voucherTypes,
  journalStatuses,
  entryDirections,
} from "#lib/validation-schemas/enums.ts";
import { timestamps } from "./shared-fields";
import { sql } from "drizzle-orm";

export const accounts = snakeCase.table(
  "accounts",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    parentId: text().references((): AnySQLiteColumn => accounts.id),
    name: text().notNull(),
    code: text(),

    type: text({ enum: rootAccountTypes }).notNull(),
    subType: text({ enum: allAccountCategories }).notNull(),
    cashFlowType: text({ enum: cashFlowCategories }).notNull(),
    normalBalance: text({ enum: balanceTypes }),

    isGroup: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),

    description: text(),
    ...timestamps,
  },
  (table) => [
    unique("unique_account_name_per_organization").on(
      table.organizationId,
      table.name,
    ),
    unique("unique_account_code_per_organization").on(
      table.organizationId,
      table.code,
    ),
  ],
);

export const journals = snakeCase.table(
  "journals",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    reversesJournalId: text().references((): AnySQLiteColumn => journals.id),

    type: text({ enum: voucherTypes }).notNull(),
    number: text().notNull(),
    status: text({ enum: journalStatuses }).notNull(),

    date: integer({ mode: "timestamp" }).notNull(),
    narration: text().notNull(),

    referenceDoc: text(),
    referenceDocId: text(),

    postedAt: integer({ mode: "timestamp" }),
    ...timestamps,
  },
  (table) => [
    unique("unique_journal_number_per_org").on(
      table.organizationId,
      table.number,
    ),
  ],
);

export const journalEntries = snakeCase.table(
  "journal_entries",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    journalId: text()
      .notNull()
      .references(() => journals.id),
    accountId: text()
      .notNull()
      .references(() => accounts.id),
    entryType: text({ enum: entryDirections }).notNull(),
    amount: integer().notNull(),
    remarks: text(),
    ...timestamps,
  },
  (table) => [
    check("chk_journal_entries_amount_positive", sql`${table.amount} > 0`),
    index("idx_journal_entries_account_id").on(table.accountId),
  ],
);
