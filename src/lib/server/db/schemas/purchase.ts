import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import {
  docWorkflowStatuses,
  purchaseAndSaleDocTypes,
} from "#lib/enums/documents.ts";
import { accounts, journals } from "./accounting";
import { productStock, products, services, warehouses } from "./inventories";
import { organizationAddresses, organizations } from "./organizations";
import { vendorAddresses, vendors } from "./parties";
import { timestamps, uuidText } from "./shared-fields";
import { taxes } from "./taxes";

export const purchaseTerms = snakeCase.table(
  "purchase_terms",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    forDocType: text({ enum: purchaseAndSaleDocTypes }),
    title: text().notNull(),
    terms: text().notNull(),
    isDefault: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    unique("uq_purchase_terms_title_per_org").on(
      table.organizationId,
      table.title,
    ),
    index("idx_purchase_terms_org_doc_type").on(
      table.organizationId,
      table.forDocType,
    ),
  ],
);

export const purchaseDocs = snakeCase.table(
  "purchase_document",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    vendorId: text()
      .notNull()
      .references(() => vendors.id),

    vendorBillingAddressId: text()
      .notNull()
      .references(() => vendorAddresses.id),
    vendorShippingAddressId: text()
      .notNull()
      .references(() => vendorAddresses.id),
    billingAddressId: text()
      .notNull()
      .references(() => organizationAddresses.id),
    shippingAddressId: text()
      .notNull()
      .references(() => organizationAddresses.id),

    warehouseId: text().references(() => warehouses.id),
    termsId: text().references(() => purchaseTerms.id),
    journalId: text().references(() => journals.id),
    parentDocId: text(),

    type: text({ enum: purchaseAndSaleDocTypes }).notNull(),
    status: text({ enum: docWorkflowStatuses }).notNull().default("DRAFT"),
    date: integer({ mode: "timestamp" }).notNull(),
    deliveryDate: integer({ mode: "timestamp" }),
    dueDate: integer({ mode: "timestamp" }),
    number: text().notNull(),

    isReverseCharge: integer({ mode: "boolean" }).notNull().default(false),
    isItcEligible: integer({ mode: "boolean" }).notNull().default(true),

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
      "chk_purchase_docs_posted_timestamp",
      sql`${table.status} != 'POSTED' OR ${table.postedAt} IS NOT NULL`,
    ),
    unique("uq_purchase_doc_number_per_org_type").on(
      table.organizationId,
      table.type,
      table.number,
    ),
    index("idx_purchase_docs_org_date").on(table.organizationId, table.date),
    index("idx_purchase_docs_org_vendor").on(
      table.organizationId,
      table.vendorId,
    ),
    index("idx_purchase_docs_org_status_type").on(
      table.organizationId,
      table.status,
      table.type,
    ),
    index("idx_purchase_docs_journal_id").on(table.journalId),
    index("idx_purchase_docs_parent_doc_id").on(table.parentDocId),
  ],
);

export const purchaseDocLineItems = snakeCase.table(
  "purchase_doc_line_items",
  {
    id: uuidText(),
    purchaseDocId: text()
      .notNull()
      .references(() => purchaseDocs.id, { onDelete: "cascade" }),
    lineNumber: integer().notNull().default(1),

    productId: text().references(() => products.id),
    serviceId: text().references(() => services.id),
    warehouseId: text().references(() => warehouses.id),
    productStockId: text().references(() => productStock.id),
    accountId: text().references(() => accounts.id),
    taxId: text().references(() => taxes.id),

    hsnOrSacCode: text(),
    taxRate: integer().notNull().default(0),

    price: integer().notNull(),
    quantity: integer().notNull(),
    discountPercent: integer().notNull().default(0),
    discountAmount: integer().notNull().default(0),

    description: text(),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_purchase_line_item_has_item",
      sql`(${table.productId} IS NOT NULL AND ${table.serviceId} IS NULL) OR (${table.productId} IS NULL AND ${table.serviceId} IS NOT NULL)`,
    ),
    check(
      "chk_purchase_line_item_non_negative",
      sql`${table.lineNumber} > 0 AND ${table.quantity} > 0 AND ${table.price} >= 0 AND ${table.discountPercent} >= 0 AND ${table.discountPercent} <= 10000 AND ${table.discountAmount} >= 0 AND ${table.taxRate} >= 0`,
    ),
    index("idx_purchase_line_items_doc_id").on(table.purchaseDocId),
    index("idx_purchase_line_items_product_id").on(table.productId),
    index("idx_purchase_line_items_service_id").on(table.serviceId),
    index("idx_purchase_line_items_account_id").on(table.accountId),
    index("idx_purchase_line_items_stock_id").on(table.productStockId),
  ],
);

export type PurchaseDoc = typeof purchaseDocs.$inferSelect;
export type NewPurchaseDoc = typeof purchaseDocs.$inferInsert;
export type PurchaseDocLineItem = typeof purchaseDocLineItems.$inferSelect;
export type NewPurchaseDocLineItem = typeof purchaseDocLineItems.$inferInsert;
export type PurchaseTerm = typeof purchaseTerms.$inferSelect;
