import { check, integer, snakeCase, text } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { organizationTypes } from "#lib/enums/organizations.ts";
import {
  addressFields,
  contactFields,
  timestamps,
  uuidText,
} from "./shared-fields";

export const organizations = snakeCase.table(
  "organizations",
  {
    id: uuidText(),
    name: text().unique().notNull(),
    type: text({ enum: organizationTypes }).notNull(),
    registrationId: text(),
    emailAddress: text(),
    contactNumber: text(),
    websiteUrl: text(),

    fyStartDate: integer(),
    fyStartMonth: integer(),
    fyEndDate: integer(),
    fyEndMonth: integer(),

    gstRegistration: integer({ mode: "boolean" }).notNull().default(false),
    gstin: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_org_gstin_consistency",
      sql`(${table.gstRegistration} = 1 AND ${table.gstin} IS NOT NULL) OR (${table.gstRegistration} = 0 AND ${table.gstin} IS NULL)`,
    ),
    check(
      "chk_org_fy_months",
      sql`(${table.fyStartMonth} IS NULL OR (${table.fyStartMonth} BETWEEN 1 AND 12)) AND (${table.fyEndMonth} IS NULL OR (${table.fyEndMonth} BETWEEN 1 AND 12))`,
    ),
  ],
);

export const organizationAddresses = snakeCase.table("organization_addresses", {
  id: uuidText(),
  organizationId: text()
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  ...addressFields,
  ...timestamps,
});

export const organizationContacts = snakeCase.table("organization_contacts", {
  id: uuidText(),
  organizationId: text()
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  ...contactFields,
  ...timestamps,
});

export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type OrganizationAddress = typeof organizationAddresses.$inferSelect;
export type OrganizationContact = typeof organizationContacts.$inferSelect;
