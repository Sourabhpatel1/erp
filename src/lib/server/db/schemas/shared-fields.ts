import { salutations } from "#lib/validation-schemas/enums.ts";
import {
  indianDistricts,
  indianStateNames,
} from "#lib/validation-schemas/states.ts";
import { integer, text } from "drizzle-orm/sqlite-core";

export const timestamps = {
  createdAt: integer({ mode: "timestamp" }).$default(() => new Date()),
  updatedAt: integer({ mode: "timestamp" }).$onUpdate(() => new Date()),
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
};

export const contactFields = {
  salutation: text({ enum: salutations }).notNull(),
  name: text().notNull(),
  designation: text().notNull(),
  emailAddress: text().notNull(),
  contactNumber: text().notNull(),
  comments: text(),
};
