import {
  check,
  integer,
  snakeCase,
  text,
  unique,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { organizations } from "./organizations";
import { accounts } from "./accounting";
import {
  stockItemTypes,
  stockMovementDirections,
  stockMovementTypes,
  valuationMethods,
} from "#lib/validation-schemas/enums.ts";
import { taxes } from "./taxes";
import { timestamps } from "./shared-fields";
import {
  indianDistricts,
  indianStateNames,
} from "#lib/validation-schemas/states.ts";
import { sql } from "drizzle-orm";

export const units = snakeCase.table(
  "units",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    name: text().notNull(),
    abbr: text().notNull(),
  },
  (table) => [
    unique("unique_unit_name_per_org").on(
      table.organizationId,
      table.name,
      table.abbr,
    ),
  ],
);

export const warehouses = snakeCase.table(
  "warehouses",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),

    name: text().notNull(),

    location: text(),
    state: text({ enum: indianStateNames }),
    district: text({ enum: indianDistricts }),
    postalCode: text().notNull(),
    emailAddress: text(),
    contactNumber: text(),

    isActive: integer({ mode: "boolean" }).notNull().default(true),

    description: text(),
    ...timestamps,
  },
  (table) => [
    unique("unique_warehouse_per_org").on(table.organizationId, table.name),
  ],
);

export const products = snakeCase.table(
  "products",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    inventoryAccountId: text()
      .notNull()
      .references(() => accounts.id),
    costAccountId: text()
      .notNull()
      .references(() => accounts.id),
    unitId: text()
      .notNull()
      .references(() => units.id),
    parentId: text().references((): AnySQLiteColumn => products.id),

    purchaseTaxId: text().references(() => taxes.id),
    salesTaxId: text().references(() => taxes.id),

    name: text().notNull(),
    type: text({ enum: stockItemTypes }).notNull().default("TRADE_GOODS"),

    valuationMethod: text({ enum: valuationMethods }).notNull().default("FIFO"),

    hsnCode: text(),
    sku: text(),
    reorderLevel: integer().notNull().default(0),

    description: text(),

    isCategory: integer({ mode: "boolean" }).default(false),
    isActive: integer({ mode: "boolean" }).default(true),
    ...timestamps,
  },
  (table) => [
    unique("uniue_product_name_per_org").on(table.organizationId, table.name),
    unique().on(table.organizationId, table.sku),
  ],
);

export const services = snakeCase.table(
  "services",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    costAccountId: text()
      .notNull()
      .references(() => accounts.id),
    unitId: text()
      .notNull()
      .references(() => units.id),
    parentId: text().references((): AnySQLiteColumn => services.id),
    purchaseTaxId: text().references(() => taxes.id),
    salesTaxId: text().references(() => taxes.id),

    name: text().notNull(),
    code: text(),
    sacCode: text(),

    description: text(),
    isCategory: integer({ mode: "boolean" }).default(false),
    isActive: integer({ mode: "boolean" }).default(true),

    ...timestamps,
  },
  (table) => [
    unique("unique_service_per_org").on(table.organizationId, table.name),
    unique("unique_service_code_per_org").on(table.organizationId, table.code),
  ],
);

export const productStock = snakeCase.table("product_stock", {
  id: text()
    .primaryKey()
    .$default(() => Bun.randomUUIDv7()),
  productId: text()
    .notNull()
    .references(() => products.id),
  warehouseId: text()
    .notNull()
    .references(() => warehouses.id),

  receivedQuantity: integer().notNull(),
  remainingQuantity: integer().notNull(),
  unitPrice: integer().notNull(),

  batchNo: text(),
  manufacturingDate: integer({ mode: "timestamp" }),
  expiryDate: integer({ mode: "timestamp" }),
  ...timestamps,
});

export const stockMovements = snakeCase.table(
  "stock_movements",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    warehouseId: text()
      .notNull()
      .references(() => warehouses.id),
    productId: text()
      .notNull()
      .references(() => products.id),

    productStockId: text().references(() => productStock.id),
    journalId: text(), // Link to journal header if posted from an accounting voucher
    accountId: text().references(() => accounts.id), // Inventory or cost account affected
    transferId: text(), // Pairs TRANSFER_OUT and TRANSFER_IN rows

    movementDate: integer({ mode: "timestamp" }).notNull(),
    direction: text({ enum: stockMovementDirections }).notNull(),
    type: text({ enum: stockMovementTypes }).notNull(),

    quantity: integer().notNull(),
    unitPrice: integer().notNull().default(0),
    totalValue: integer().notNull().default(0),

    notes: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_stock_movements_positive_values",
      sql`${table.quantity} > 0 AND ${table.unitPrice} >= 0 AND ${table.totalValue} >= 0`,
    ),
  ],
);
