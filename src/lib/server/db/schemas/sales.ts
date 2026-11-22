import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
} from "drizzle-orm/sqlite-core";
import { organizationAddresses, organizations } from "./organizations";
import { customerAddresses, customers } from "./parties";
import { products, productStock, services, warehouses } from "./inventories";
import { accounts, journals } from "./accounting";
import { taxes } from "./taxes";
import { timestamps } from "./shared-fields";
import { purchaseAndSaleDocTypes } from "#lib/validation-schemas/enums.ts";

export const docWorkflowStatuses = [
  "DRAFT",
  "POSTED",
  "CANCELLED",
  "VOID",
] as const;

export const salesTerms = snakeCase.table(
  "sales_terms",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    forDocType: text({ enum: purchaseAndSaleDocTypes }),
    title: text().notNull(),
    terms: text().notNull(),
    isDefault: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    unique("unique_sales_terms_title_per_org").on(
      table.organizationId,
      table.title,
    ),
    index("idx_sales_terms_org_doc_type").on(
      table.organizationId,
      table.forDocType,
    ),
  ],
);

export const salesDocs = snakeCase.table(
  "sales_document",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    organizationId: text()
      .notNull()
      .references(() => organizations.id),
    customerId: text()
      .notNull()
      .references(() => customers.id),

    customerBillingAddressId: text()
      .notNull()
      .references(() => customerAddresses.id),
    customerShippingAddressId: text()
      .notNull()
      .references(() => customerAddresses.id),
    billingAddressId: text()
      .notNull()
      .references(() => organizationAddresses.id),
    shippingAddressId: text()
      .notNull()
      .references(() => organizationAddresses.id),

    warehouseId: text().references(() => warehouses.id),
    termsId: text().references(() => salesTerms.id),
    journalId: text().references(() => journals.id),
    parentDocId: text(),

    type: text({ enum: purchaseAndSaleDocTypes }).notNull(),
    status: text({ enum: docWorkflowStatuses }).notNull().default("DRAFT"),
    date: integer({ mode: "timestamp" }).notNull(),
    deliveryDate: integer({ mode: "timestamp" }),
    dueDate: integer({ mode: "timestamp" }),
    number: text().notNull(),

    isReverseCharge: integer({ mode: "boolean" }).notNull().default(false),

    referenceDoc: text(),
    referenceNum: text(),
    remarks: text(),

    postedAt: integer({ mode: "timestamp" }),
    postedBy: text(),
    voidedAt: integer({ mode: "timestamp" }),
    voidReason: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_sales_docs_posted_timestamp",
      sql`${table.status} != 'POSTED' OR ${table.postedAt} IS NOT NULL`,
    ),
    unique("unique_sales_doc_number_per_org_type").on(
      table.organizationId,
      table.type,
      table.number,
    ),
    index("idx_sales_docs_org_date").on(table.organizationId, table.date),
    index("idx_sales_docs_org_customer").on(
      table.organizationId,
      table.customerId,
    ),
    index("idx_sales_docs_org_status_type").on(
      table.organizationId,
      table.status,
      table.type,
    ),
    index("idx_sales_docs_journal_id").on(table.journalId),
    index("idx_sales_docs_parent_doc_id").on(table.parentDocId),
  ],
);

export const salesDocLineItems = snakeCase.table(
  "sales_doc_line_items",
  {
    id: text()
      .primaryKey()
      .$default(() => Bun.randomUUIDv7()),
    salesDocId: text()
      .notNull()
      .references(() => salesDocs.id, { onDelete: "cascade" }),
    lineNumber: integer().notNull().default(1),

    productId: text().references(() => products.id),
    serviceId: text().references(() => services.id),
    warehouseId: text().references(() => warehouses.id),
    productStockId: text().references(() => productStock.id),
    accountId: text().references(() => accounts.id),
    taxId: text().references(() => taxes.id),

    // Snapshot of HSN/SAC & Rate at Billing Time (rate in bps, e.g., 1800 = 18%)
    hsnOrSacCode: text(),
    taxRate: integer().notNull().default(0),

    // Quantities & Discounts (minor units for price/discountAmount; bps for discountPercent)
    price: integer().notNull(),
    quantity: integer().notNull(),
    discountPercent: integer().notNull().default(0),
    discountAmount: integer().notNull().default(0),

    description: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_sales_line_item_has_item",
      sql`(${table.productId} IS NOT NULL AND ${table.serviceId} IS NULL) OR (${table.productId} IS NULL AND ${table.serviceId} IS NOT NULL)`,
    ),
    check(
      "chk_sales_line_item_non_negative",
      sql`${table.lineNumber} > 0 AND ${table.quantity} > 0 AND ${table.price} >= 0 AND ${table.discountPercent} >= 0 AND ${table.discountPercent} <= 10000 AND ${table.discountAmount} >= 0 AND ${table.taxRate} >= 0`,
    ),
    index("idx_sales_line_items_doc_id").on(table.salesDocId),
    index("idx_sales_line_items_product_id").on(table.productId),
    index("idx_sales_line_items_service_id").on(table.serviceId),
    index("idx_sales_line_items_account_id").on(table.accountId),
    index("idx_sales_line_items_stock_id").on(table.productStockId),
  ],
);
