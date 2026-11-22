import {
  check,
  integer,
  snakeCase,
  text,
  unique,
} from "drizzle-orm/sqlite-core";
import { organizations } from "./organizations";
import { organizationTypes } from "#lib/validation-schemas/enums.ts";
import { accounts } from "./accounting";
import { addressFields, contactFields, timestamps } from "./shared-fields";
import { sql } from "drizzle-orm";

export const customers = snakeCase.table(
  "customers",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    accountId: text()
      .notNull()
      .references(() => accounts.id),
    name: text().notNull(),
    type: text({ enum: organizationTypes }).notNull(),
    gstRegistration: integer({ mode: "boolean" }).notNull().default(false),
    gstin: text(),
    code: text(),
    ...timestamps,
  },
  (table) => [
    unique("unique_customer_name_per_org").on(table.organizationId, table.name),
    unique("unique_customer_gst_per_org").on(table.organizationId, table.gstin),
    check(
      "check_gstin_for_registered_customers",
      sql`(${table.gstRegistration} = 1 AND ${table.gstin} IS NOT NULL) OR (${table.gstRegistration} = 0 AND ${table.gstin} IS NULL)`,
    ),
  ],
);

export const customerAddresses = snakeCase.table("customer_addresses", {
  id: text()
    .primaryKey()
    .$default(() => Bun.randomUUIDv7()),
  customerId: text()
    .notNull()
    .references(() => customers.id),
  ...addressFields,
  ...timestamps,
});

export const customerContacts = snakeCase.table("customer_contacts", {
  id: text()
    .primaryKey()
    .$default(() => Bun.randomUUIDv7()),
  customerId: text()
    .notNull()
    .references(() => customers.id),
  ...contactFields,
  ...timestamps,
});

export const vendors = snakeCase.table(
  "vendors",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    accountId: text()
      .notNull()
      .references(() => accounts.id),
    name: text().notNull(),
    type: text({ enum: organizationTypes }).notNull(),
    gstRegistration: integer({ mode: "boolean" }).notNull().default(false),
    gstin: text(),
    code: text(),
    ...timestamps,
  },

  (table) => [
    unique("unique_vendor_name_per_org").on(table.organizationId, table.name),
    unique("unique_vendor_gst_per_org").on(table.organizationId, table.gstin),
    check(
      "check_gstin_for_registered_vendors",
      sql`(${table.gstRegistration} = 1 AND ${table.gstin} IS NOT NULL) OR (${table.gstRegistration} = 0 AND ${table.gstin} IS NULL)`,
    ),
  ],
);

export const vendorAddresses = snakeCase.table("vendor_addresses", {
  id: text()
    .primaryKey()
    .$default(() => Bun.randomUUIDv7()),
  vendorId: text()
    .notNull()
    .references(() => vendors.id),
  ...addressFields,
  ...timestamps,
});

export const vendorContacts = snakeCase.table("vendor_contacts", {
  id: text()
    .primaryKey()
    .$default(() => Bun.randomUUIDv7()),
  vendorId: text()
    .notNull()
    .references(() => vendors.id),
  ...contactFields,
  ...timestamps,
});
