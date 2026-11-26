import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { taxComponentTypes } from "#lib/enums/taxes.ts";
import { accounts } from "./accounting";
import { organizations } from "./organizations";
import { timestamps, uuidText } from "./shared-fields";

export const taxes = snakeCase.table(
  "taxes",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text().notNull(),
    code: text(),
    rateBps: integer().notNull().default(0),
    isCompound: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    description: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_taxes_rate_bps",
      sql`${table.rateBps} >= 0 AND ${table.rateBps} <= 10000`,
    ),
    unique("uq_tax_name_per_org").on(table.organizationId, table.name),
    unique("uq_tax_code_per_org").on(table.organizationId, table.code),
    index("idx_taxes_org_active").on(table.organizationId, table.isActive),
  ],
);

export const taxComponents = snakeCase.table(
  "tax_components",
  {
    id: uuidText(),
    taxId: text()
      .notNull()
      .references(() => taxes.id, { onDelete: "cascade" }),
    accountId: text().references(() => accounts.id),
    componentType: text({ enum: taxComponentTypes }).notNull(),
    name: text().notNull(),
    rateBps: integer().notNull().default(0),
    sortOrder: integer().notNull().default(1),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_tax_components_rate_order",
      sql`${table.rateBps} >= 0 AND ${table.rateBps} <= 10000 AND ${table.sortOrder} > 0`,
    ),
    index("idx_tax_components_tax_id").on(table.taxId),
  ],
);

export type Tax = typeof taxes.$inferSelect;
export type NewTax = typeof taxes.$inferInsert;
export type TaxComponent = typeof taxComponents.$inferSelect;
export type NewTaxComponent = typeof taxComponents.$inferInsert;
