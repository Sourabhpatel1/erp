import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { organizationTypes } from "#lib/enums/organizations.ts";
import { accounts } from "./accounting";
import { organizations } from "./organizations";
import {
  addressFields,
  contactFields,
  timestamps,
  uuidText,
} from "./shared-fields";

export const customers = snakeCase.table(
  "customers",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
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
    check(
      "chk_customer_gstin_consistency",
      sql`(${table.gstRegistration} = 1 AND ${table.gstin} IS NOT NULL) OR (${table.gstRegistration} = 0 AND ${table.gstin} IS NULL)`,
    ),
    unique("uq_customer_name_per_org").on(table.organizationId, table.name),
    unique("uq_customer_gst_per_org").on(table.organizationId, table.gstin),
    unique("uq_customer_code_per_org").on(table.organizationId, table.code),
    index("idx_customers_org_name").on(table.organizationId, table.name),
  ],
);

export const customerAddresses = snakeCase.table("customer_addresses", {
  id: uuidText(),
  customerId: text()
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  ...addressFields,
  ...timestamps,
});

export const customerContacts = snakeCase.table("customer_contacts", {
  id: uuidText(),
  customerId: text()
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  ...contactFields,
  ...timestamps,
});

export const vendors = snakeCase.table(
  "vendors",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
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
    check(
      "chk_vendor_gstin_consistency",
      sql`(${table.gstRegistration} = 1 AND ${table.gstin} IS NOT NULL) OR (${table.gstRegistration} = 0 AND ${table.gstin} IS NULL)`,
    ),
    unique("uq_vendor_name_per_org").on(table.organizationId, table.name),
    unique("uq_vendor_gst_per_org").on(table.organizationId, table.gstin),
    unique("uq_vendor_code_per_org").on(table.organizationId, table.code),
    index("idx_vendors_org_name").on(table.organizationId, table.name),
  ],
);

export const vendorAddresses = snakeCase.table("vendor_addresses", {
  id: uuidText(),
  vendorId: text()
    .notNull()
    .references(() => vendors.id, { onDelete: "cascade" }),
  ...addressFields,
  ...timestamps,
});

export const vendorContacts = snakeCase.table("vendor_contacts", {
  id: uuidText(),
  vendorId: text()
    .notNull()
    .references(() => vendors.id, { onDelete: "cascade" }),
  ...contactFields,
  ...timestamps,
});

export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
export type CustomerAddress = typeof customerAddresses.$inferSelect;
export type CustomerContact = typeof customerContacts.$inferSelect;
export type Vendor = typeof vendors.$inferSelect;
export type NewVendor = typeof vendors.$inferInsert;
export type VendorAddress = typeof vendorAddresses.$inferSelect;
export type VendorContact = typeof vendorContacts.$inferSelect;
