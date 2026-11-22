import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { organizations } from "./organizations";
import { timestamps } from "./shared-fields";
import { accounts } from "./accounting";
import { taxComponentTypes } from "#lib/validation-schemas/enums.ts";

export const taxes = sqliteTable(
  "taxes",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),

    name: text().notNull(), // e.g., "GST 18% Intra-State", "GST 18% Inter-State"
    totalRate: integer().notNull(), // e.g., 1800 = 18.00%, 250 = 2.50%
    outOfStateSupply: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    description: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_taxes_total_rate_bps_non_negative",
      sql`${table.totalRate} >= 0`,
    ),
    uniqueIndex("uq_taxes_tenant_name").on(table.organizationId, table.name),
    index("idx_taxes_tenant_rate_scope").on(
      table.organizationId,
      table.totalRate,
      table.outOfStateSupply,
    ),
  ],
);

export const taxComponents = sqliteTable(
  "tax_components",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    taxId: text()
      .notNull()
      .references(() => taxes.id, { onDelete: "cascade" }),
    componentType: text({ enum: taxComponentTypes }).notNull().default("OTHER"),
    rate: integer().notNull(),
    description: text(),
    liabilityAccountId: text("liability_account_id").references(
      () => accounts.id,
      { onDelete: "restrict" },
    ),
    assetAccountId: text("asset_account_id").references(() => accounts.id, {
      onDelete: "restrict",
    }),
    ...timestamps,
  },
  (table) => [
    check("chk_tax_components_rate_bps_non_negative", sql`${table.rate} >= 0`),
    index("idx_tax_components_tax_id").on(table.taxId),
  ],
);
