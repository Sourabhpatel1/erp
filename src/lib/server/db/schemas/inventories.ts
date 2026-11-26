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
  stockItemTypes,
  stockMovementDirections,
  stockMovementTypes,
  valuationMethods,
} from "#lib/enums/inventories.ts";
import {
  indianDistricts,
  indianStateNames,
} from "#lib/validation-schemas/states.ts";
import { accounts, journals } from "./accounting";
import { organizations } from "./organizations";
import { timestamps, uuidText } from "./shared-fields";
import { taxes } from "./taxes";

export const units = snakeCase.table(
  "units",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text().notNull(),
    abbr: text().notNull(),
    ...timestamps,
  },
  (table) => [
    unique("uq_unit_name_abbr_per_org").on(
      table.organizationId,
      table.name,
      table.abbr,
    ),
  ],
);

export const warehouses = snakeCase.table(
  "warehouses",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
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
    unique("uq_warehouse_name_per_org").on(table.organizationId, table.name),
    index("idx_warehouses_org_active").on(table.organizationId, table.isActive),
  ],
);

export const products = snakeCase.table(
  "products",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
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

    isCategory: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    check("chk_products_reorder_level", sql`${table.reorderLevel} >= 0`),
    unique("uq_product_name_per_org").on(table.organizationId, table.name),
    unique("uq_product_sku_per_org").on(table.organizationId, table.sku),
    index("idx_products_org_active").on(table.organizationId, table.isActive),
  ],
);

export const services = snakeCase.table(
  "services",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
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

    isCategory: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    unique("uq_service_name_per_org").on(table.organizationId, table.name),
    unique("uq_service_code_per_org").on(table.organizationId, table.code),
    index("idx_services_org_active").on(table.organizationId, table.isActive),
  ],
);

export const productStock = snakeCase.table(
  "product_stock",
  {
    id: uuidText(),
    productId: text()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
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
  },
  (table) => [
    check(
      "chk_product_stock_qty_price",
      sql`${table.receivedQuantity} >= 0 AND ${table.remainingQuantity} >= 0 AND ${table.remainingQuantity} <= ${table.receivedQuantity} AND ${table.unitPrice} >= 0`,
    ),
    index("idx_product_stock_product_wh").on(
      table.productId,
      table.warehouseId,
    ),
  ],
);

export const stockMovements = snakeCase.table(
  "stock_movements",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    warehouseId: text()
      .notNull()
      .references(() => warehouses.id),
    productId: text()
      .notNull()
      .references(() => products.id),

    productStockId: text().references(() => productStock.id),
    journalId: text().references(() => journals.id),
    accountId: text().references(() => accounts.id),
    transferId: text(),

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
    index("idx_stock_movements_org_date").on(
      table.organizationId,
      table.movementDate,
    ),
    index("idx_stock_movements_product").on(table.productId),
  ],
);

export type Unit = typeof units.$inferSelect;
export type NewUnit = typeof units.$inferInsert;
export type Warehouse = typeof warehouses.$inferSelect;
export type NewWarehouse = typeof warehouses.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Service = typeof services.$inferSelect;
export type NewService = typeof services.$inferInsert;
export type ProductStock = typeof productStock.$inferSelect;
export type NewProductStock = typeof productStock.$inferInsert;
export type StockMovement = typeof stockMovements.$inferSelect;
export type NewStockMovement = typeof stockMovements.$inferInsert;
