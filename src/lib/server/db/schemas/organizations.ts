import { organizationTypes } from "#lib/validation-schemas/enums.ts";
import { check, integer, snakeCase, text } from "drizzle-orm/sqlite-core";
import { addressFields, contactFields, timestamps } from "./shared-fields";
import { sql } from "drizzle-orm";

export const organizations = snakeCase.table(
  "organizations",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),

    //General Details
    name: text().unique().notNull(),
    type: text({ enum: organizationTypes }).notNull(),
    registrationId: text(),
    emailAddress: text(),
    contactNumber: text(),
    websiteUrl: text(),

    //Financial Year
    fyStatDate: integer(),
    fyStartMonth: integer(),
    fyEndDate: integer(),
    fyEndMonth: integer(),

    //GST DETAILS
    gstRegistration: integer({ mode: "boolean" }).default(false),
    gstin: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "check_gstin_for_registered_organizations",
      sql`(${table.gstRegistration} = 1 AND ${table.gstin} IS NOT NULL) OR (${table.gstRegistration} = 0 AND ${table.gstin} IS NULL)`,
    ),
  ],
);

export const organizationAddresses = snakeCase.table("organization_addresses", {
  id: text()
    .primaryKey()
    .$default(() => Bun.randomUUIDv7()),
  organizationId: text()
    .notNull()
    .references(() => organizations.id),
  ...addressFields,
  ...timestamps,
});

export const organizationContacts = snakeCase.table("organization_contacts", {
  id: text()
    .primaryKey()
    .$default(() => Bun.randomUUIDv7()),
  organizationId: text()
    .notNull()
    .references(() => organizations.id),
  ...contactFields,
  ...timestamps,
});
