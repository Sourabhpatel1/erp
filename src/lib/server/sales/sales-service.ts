import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../db";
import {
  salesDocs,
  salesDocLineItems,
  type SalesDoc,
  type SalesDocLineItem,
} from "../db/schemas/sales";
import { customers } from "../db/schemas/parties";
import { products, services } from "../db/schemas/inventories";
import { taxes, taxComponents } from "../db/schemas/taxes";
import { accounts } from "../db/schemas/accounting";
import { createJournalVoucher, voidJournalVoucher } from "../accounting/journal-service";
import { recordOutwardStock, recordInwardStock } from "../inventory/stock-service";
import type { PurchaseAndSaleDocType } from "$lib/enums/documents";

export interface CreateSalesLineInput {
  productId?: string | null;
  serviceId?: string | null;
  warehouseId?: string | null;
  accountId?: string | null;
  taxId?: string | null;
  hsnOrSacCode?: string | null;
  taxRate?: number; // basis points
  price: number; // in lowest currency unit (paise)
  quantity: number;
  discountPercent?: number; // basis points
  discountAmount?: number; // paise
  description?: string | null;
}

export interface CreateSalesDocInput {
  organizationId: string;
  customerId: string;
  customerBillingAddressId: string;
  customerShippingAddressId: string;
  billingAddressId: string;
  shippingAddressId: string;
  warehouseId?: string | null;
  termsId?: string | null;
  parentDocId?: string | null;
  type: PurchaseAndSaleDocType;
  date: Date;
  deliveryDate?: Date | null;
  dueDate?: Date | null;
  number?: string;
  isReverseCharge?: boolean;
  referenceDoc?: string | null;
  referenceNum?: string | null;
  remarks?: string | null;
  lines: CreateSalesLineInput[];
}

const docPrefixMap: Record<string, string> = {
  QUOTATION: "SQ",
  ORDER: "SO",
  INVOICE: "SINV",
  RETURN: "SR",
};

export async function getNextSalesDocNumber(
  organizationId: string,
  type: PurchaseAndSaleDocType,
): Promise<string> {
  const prefix = docPrefixMap[type] ?? "SAL";
  const year = new Date().getFullYear();
  const searchPattern = `${prefix}-${year}-%`;

  const lastDocs = await db
    .select({ number: salesDocs.number })
    .from(salesDocs)
    .where(
      and(
        eq(salesDocs.organizationId, organizationId),
        eq(salesDocs.type, type),
        sql`${salesDocs.number} LIKE ${searchPattern}`,
      ),
    )
    .orderBy(desc(salesDocs.number))
    .limit(1);

  let nextSeq = 1;
  if (lastDocs.length > 0) {
    const parts = lastDocs[0].number.split("-");
    const num = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(num)) {
      nextSeq = num + 1;
    }
  }

  return `${prefix}-${year}-${String(nextSeq).padStart(4, "0")}`;
}

/**
 * Create a new Sales document (Quotation, Sales Order, Tax Invoice, Sales Return)
 */
export async function createSalesDocument(
  input: CreateSalesDocInput,
): Promise<{ doc: SalesDoc; lines: SalesDocLineItem[] }> {
  if (input.lines.length === 0) {
    throw new Error("A sales document must have at least one line item.");
  }

  // Validate line items meet DB check constraint: exactly one of productId or serviceId
  for (let i = 0; i < input.lines.length; i++) {
    const line = input.lines[i];
    const hasProduct = Boolean(line.productId);
    const hasService = Boolean(line.serviceId);
    if ((hasProduct && hasService) || (!hasProduct && !hasService)) {
      throw new Error(
        `Line ${i + 1} must have either a product or a service specified, but not both.`,
      );
    }
  }

  const number =
    input.number ||
    (await getNextSalesDocNumber(input.organizationId, input.type));

  const [doc] = await db
    .insert(salesDocs)
    .values({
      organizationId: input.organizationId,
      customerId: input.customerId,
      customerBillingAddressId: input.customerBillingAddressId,
      customerShippingAddressId: input.customerShippingAddressId,
      billingAddressId: input.billingAddressId,
      shippingAddressId: input.shippingAddressId,
      warehouseId: input.warehouseId ?? null,
      termsId: input.termsId ?? null,
      parentDocId: input.parentDocId ?? null,
      type: input.type,
      number,
      status: "DRAFT",
      date: input.date,
      deliveryDate: input.deliveryDate ?? null,
      dueDate: input.dueDate ?? null,
      isReverseCharge: input.isReverseCharge ?? false,
      referenceDoc: input.referenceDoc ?? null,
      referenceNum: input.referenceNum ?? null,
      remarks: input.remarks ?? null,
    })
    .returning();

  const linesToInsert = input.lines.map((l, index) => ({
    salesDocId: doc.id,
    lineNumber: index + 1,
    productId: l.productId ?? null,
    serviceId: l.serviceId ?? null,
    warehouseId: input.warehouseId ?? null,
    accountId: l.accountId ?? null,
    taxId: l.taxId ?? null,
    hsnOrSacCode: l.hsnOrSacCode ?? null,
    taxRate: l.taxRate ?? 0,
    price: l.price,
    quantity: l.quantity,
    discountPercent: l.discountPercent ?? 0,
    discountAmount: l.discountAmount ?? 0,
    description: l.description ?? null,
  }));

  const insertedLines = await db
    .insert(salesDocLineItems)
    .values(linesToInsert)
    .returning();

  return { doc, lines: insertedLines };
}

/**
 * Post a sales tax invoice:
 * 1. Outwards inventory via FIFO from the warehouse.
 * 2. Creates double-entry GL journal (Debit Customer Receivable, Credit Sales Revenue, Credit Output GST).
 * 3. Updates status to POSTED.
 */
export async function postSalesInvoice(
  salesDocId: string,
  organizationId: string,
  postedBy?: string,
): Promise<SalesDoc> {
  const [doc] = await db
    .select()
    .from(salesDocs)
    .where(
      and(
        eq(salesDocs.id, salesDocId),
        eq(salesDocs.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!doc) throw new Error("Sales invoice not found.");
  if (doc.type !== "INVOICE") {
    throw new Error("Only sales documents of type INVOICE can be posted.");
  }
  if (doc.status === "POSTED") return doc;
  if (doc.status === "VOID" || doc.status === "CANCELLED") {
    throw new Error("Cannot post a cancelled or voided invoice.");
  }

  // Fetch customer details
  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, doc.customerId))
    .limit(1);

  if (!customer || !customer.accountId) {
    throw new Error(
      "Customer does not have a linked accounts receivable ledger account.",
    );
  }

  // Fetch line items
  const lines = await db
    .select()
    .from(salesDocLineItems)
    .where(eq(salesDocLineItems.salesDocId, doc.id));

  if (lines.length === 0) {
    throw new Error("Invoice has no line items.");
  }

  // 1. Deduct inventory for all physical product lines
  if (doc.warehouseId) {
    for (const line of lines) {
      if (line.productId) {
        await recordOutwardStock({
          organizationId,
          productId: line.productId,
          warehouseId: doc.warehouseId,
          quantity: line.quantity,
          movementType: "SALE",
          notes: `Sales Dispatch on Tax Invoice #${doc.number}`,
        });
      }
    }
  }

  // 2. Calculate accounting entries
  let totalBaseAmount = 0;
  let totalTaxAmount = 0;
  const journalLines: {
    accountId: string;
    entryType: "DEBIT" | "CREDIT";
    amount: number;
    remarks: string;
  }[] = [];

  for (const line of lines) {
    const lineNet = line.price * line.quantity - line.discountAmount;
    totalBaseAmount += lineNet;

    // Credit Sales / Revenue ledger
    let creditAccountId = line.accountId;
    if (!creditAccountId) {
      // Find fallback Operating Revenue account
      const [fallback] = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.organizationId, organizationId),
            eq(accounts.subType, "SALES_AND_SERVICES"),
          ),
        )
        .limit(1);
      creditAccountId = fallback?.id;
    }

    if (!creditAccountId) {
      // Fallback to any REVENUES account
      const [anyIncome] = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.organizationId, organizationId),
            eq(accounts.type, "REVENUES"),
          ),
        )
        .limit(1);
      creditAccountId = anyIncome?.id;
    }

    if (!creditAccountId) {
      throw new Error("Unable to resolve sales revenue ledger account.");
    }

    journalLines.push({
      accountId: creditAccountId,
      entryType: "CREDIT",
      amount: lineNet,
      remarks: line.description || `Sale of items on invoice ${doc.number}`,
    });

    // Credit Output GST components
    if (line.taxId) {
      const [taxRecord] = await db
        .select()
        .from(taxes)
        .where(eq(taxes.id, line.taxId))
        .limit(1);

      if (taxRecord && taxRecord.rateBps > 0) {
        const lineTax = Math.round((lineNet * taxRecord.rateBps) / 10000);
        totalTaxAmount += lineTax;

        const comps = await db
          .select()
          .from(taxComponents)
          .where(eq(taxComponents.taxId, line.taxId));

        if (comps.length > 0) {
          for (const comp of comps) {
            const compTax = Math.round((lineNet * comp.rateBps) / 10000);
            if (compTax > 0 && comp.accountId) {
              journalLines.push({
                accountId: comp.accountId,
                entryType: "CREDIT",
                amount: compTax,
                remarks: `Output ${comp.name} on ${doc.number}`,
              });
            }
          }
        }
      }
    }
  }

  const grandTotal = totalBaseAmount + totalTaxAmount;

  // Debit Customer Receivable Account
  journalLines.push({
    accountId: customer.accountId,
    entryType: "DEBIT",
    amount: grandTotal,
    remarks: `Receivable from ${customer.name} for tax invoice ${doc.number}`,
  });

  // Post Journal Voucher
  const { journal } = await createJournalVoucher({
    organizationId,
    type: "SALES",
    date: doc.date,
    narration: `Sales Tax Invoice #${doc.number} to ${customer.name}`,
    referenceDoc: doc.number,
    referenceDocId: doc.id,
    lines: journalLines,
    postImmediately: true,
  });

  // Update sales document status
  const [postedDoc] = await db
    .update(salesDocs)
    .set({
      status: "POSTED",
      postedAt: new Date(),
      postedBy: postedBy ?? null,
      journalId: journal.id,
    })
    .where(eq(salesDocs.id, doc.id))
    .returning();

  return postedDoc;
}

/**
 * Update an existing DRAFT sales document and replace its line items.
 */
export async function updateSalesDocument(
  salesDocId: string,
  organizationId: string,
  input: Omit<CreateSalesDocInput, "organizationId" | "number">,
): Promise<{ doc: SalesDoc; lines: SalesDocLineItem[] }> {
  const [existing] = await db
    .select()
    .from(salesDocs)
    .where(
      and(
        eq(salesDocs.id, salesDocId),
        eq(salesDocs.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!existing) throw new Error("Sales document not found.");
  if (existing.status !== "DRAFT") {
    throw new Error("Only DRAFT sales documents can be edited.");
  }
  if (input.lines.length === 0) {
    throw new Error("A sales document must have at least one line item.");
  }

  for (let i = 0; i < input.lines.length; i++) {
    const line = input.lines[i];
    const hasProduct = Boolean(line.productId);
    const hasService = Boolean(line.serviceId);
    if ((hasProduct && hasService) || (!hasProduct && !hasService)) {
      throw new Error(
        `Line ${i + 1} must have either a product or a service specified, but not both.`,
      );
    }
  }

  const [updatedDoc] = await db
    .update(salesDocs)
    .set({
      customerId: input.customerId,
      customerBillingAddressId: input.customerBillingAddressId,
      customerShippingAddressId: input.customerShippingAddressId,
      billingAddressId: input.billingAddressId,
      shippingAddressId: input.shippingAddressId,
      warehouseId: input.warehouseId ?? null,
      termsId: input.termsId ?? null,
      parentDocId: input.parentDocId ?? null,
      type: input.type,
      date: input.date,
      deliveryDate: input.deliveryDate ?? null,
      dueDate: input.dueDate ?? null,
      isReverseCharge: input.isReverseCharge ?? false,
      referenceDoc: input.referenceDoc ?? null,
      referenceNum: input.referenceNum ?? null,
      remarks: input.remarks ?? null,
    })
    .where(eq(salesDocs.id, salesDocId))
    .returning();

  await db
    .delete(salesDocLineItems)
    .where(eq(salesDocLineItems.salesDocId, salesDocId));

  const linesToInsert = input.lines.map((l, index) => ({
    salesDocId,
    lineNumber: index + 1,
    productId: l.productId ?? null,
    serviceId: l.serviceId ?? null,
    warehouseId: input.warehouseId ?? null,
    accountId: l.accountId ?? null,
    taxId: l.taxId ?? null,
    hsnOrSacCode: l.hsnOrSacCode ?? null,
    taxRate: l.taxRate ?? 0,
    price: l.price,
    quantity: l.quantity,
    discountPercent: l.discountPercent ?? 0,
    discountAmount: l.discountAmount ?? 0,
    description: l.description ?? null,
  }));

  const insertedLines = await db
    .insert(salesDocLineItems)
    .values(linesToInsert)
    .returning();

  return { doc: updatedDoc, lines: insertedLines };
}

/**
 * Cancel a DRAFT sales document (CANCELLED) or Void a POSTED sales document (VOID),
 * reversing its GL journal and inventory movements when posted.
 */
export async function cancelOrVoidSalesDocument(
  salesDocId: string,
  organizationId: string,
  reason?: string,
): Promise<SalesDoc> {
  const [doc] = await db
    .select()
    .from(salesDocs)
    .where(
      and(
        eq(salesDocs.id, salesDocId),
        eq(salesDocs.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!doc) throw new Error("Sales document not found.");
  if (doc.status === "VOID" || doc.status === "CANCELLED") {
    throw new Error("Sales document is already cancelled or voided.");
  }

  const trimmedReason = reason?.trim() || null;

  if (doc.status === "DRAFT") {
    const [cancelledDoc] = await db
      .update(salesDocs)
      .set({
        status: "CANCELLED",
        voidedAt: new Date(),
        voidReason: trimmedReason || "Cancelled by user",
      })
      .where(eq(salesDocs.id, doc.id))
      .returning();
    return cancelledDoc;
  }

  // Posted document: reverse GL journal if present
  if (doc.journalId) {
    await voidJournalVoucher(
      doc.journalId,
      organizationId,
      trimmedReason || `Voided sales ${doc.type.toLowerCase()} #${doc.number}`,
    );
  }

  // Reverse outward stock if posted INVOICE with warehouse
  if (doc.warehouseId && doc.type === "INVOICE") {
    const lines = await db
      .select()
      .from(salesDocLineItems)
      .where(eq(salesDocLineItems.salesDocId, doc.id));

    for (const line of lines) {
      if (line.productId) {
        await recordInwardStock({
          organizationId,
          productId: line.productId,
          warehouseId: doc.warehouseId,
          quantity: line.quantity,
          unitPrice: line.price,
          movementType: "STOCK_ADJUSTMENT",
          notes: `Stock reversal for voided Tax Invoice #${doc.number}`,
        });
      }
    }
  }

  const [voidedDoc] = await db
    .update(salesDocs)
    .set({
      status: "VOID",
      voidedAt: new Date(),
      voidReason: trimmedReason || "Voided by user",
    })
    .where(eq(salesDocs.id, doc.id))
    .returning();

  return voidedDoc;
}
