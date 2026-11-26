import { integer, text } from "drizzle-orm/sqlite-core";
import { salutations } from "#lib/enums/shared.ts";
import {
  indianDistricts,
  indianStateNames,
} from "#lib/validation-schemas/states.ts";

export const uuidText = () =>
  text()
    .primaryKey()
    .$default(() => Bun.randomUUIDv7());

export const timestamps = {
  createdAt: integer({ mode: "timestamp" })
    .notNull()
    .$default(() => new Date()),
  updatedAt: integer({ mode: "timestamp" })
    .notNull()
    .$default(() => new Date())
    .$onUpdate(() => new Date()),
};

export const addressFields = {
  title: text().notNull(),
  address: text().notNull(),
  state: text({ enum: indianStateNames }).notNull(),
  district: text({ enum: indianDistricts }).notNull(),
  city: text().notNull(),
  postalCode: text().notNull(),
  emailAddress: text(),
  contactNumber: text(),
  isDefault: integer({ mode: "boolean" }).notNull().default(false),
};

export const contactFields = {
  salutation: text({ enum: salutations }).notNull(),
  name: text().notNull(),
  designation: text().notNull(),
  emailAddress: text().notNull(),
  contactNumber: text().notNull(),
  comments: text(),
  isDefault: integer({ mode: "boolean" }).notNull().default(false),
};
