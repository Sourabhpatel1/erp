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
  allAccountCategories,
  balanceTypes,
  cashFlowCategories,
  entryDirections,
  journalStatuses,
  rootAccountTypes,
  voucherTypes,
} from "#lib/enums/accounting.ts";
import { organizations } from "./organizations";
import { timestamps, uuidText } from "./shared-fields";

export const accounts = snakeCase.table(
  "accounts",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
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
    unique("uq_account_name_per_org").on(table.organizationId, table.name),
    unique("uq_account_code_per_org").on(table.organizationId, table.code),
    index("idx_accounts_org_type").on(table.organizationId, table.type),
    index("idx_accounts_parent").on(table.parentId),
  ],
);

export const journals = snakeCase.table(
  "journals",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    reversesJournalId: text().references((): AnySQLiteColumn => journals.id),

    type: text({ enum: voucherTypes }).notNull(),
    number: text().notNull(),
    status: text({ enum: journalStatuses }).notNull().default("DRAFT"),

    date: integer({ mode: "timestamp" }).notNull(),
    narration: text().notNull(),
    referenceDoc: text(),
    referenceDocId: text(),

    postedAt: integer({ mode: "timestamp" }),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_journals_posted_timestamp",
      sql`${table.status} != 'POSTED' OR ${table.postedAt} IS NOT NULL`,
    ),
    unique("uq_journal_number_per_org").on(table.organizationId, table.number),
    index("idx_journals_org_date").on(table.organizationId, table.date),
    index("idx_journals_org_status").on(table.organizationId, table.status),
  ],
);

export const journalEntries = snakeCase.table(
  "journal_entries",
  {
    id: uuidText(),
    journalId: text()
      .notNull()
      .references(() => journals.id, { onDelete: "cascade" }),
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
    index("idx_journal_entries_journal_id").on(table.journalId),
    index("idx_journal_entries_account_id").on(table.accountId),
  ],
);

export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
export type Journal = typeof journals.$inferSelect;
export type NewJournal = typeof journals.$inferInsert;
export type JournalEntry = typeof journalEntries.$inferSelect;
export type NewJournalEntry = typeof journalEntries.$inferInsert;
