import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../db";
import {
  purchaseDocs,
  purchaseDocLineItems,
  type PurchaseDoc,
  type PurchaseDocLineItem,
} from "../db/schemas/purchase";
import { vendors, vendorAddresses } from "../db/schemas/parties";
import { warehouses } from "../db/schemas/inventories";
import { taxes, taxComponents } from "../db/schemas/taxes";
import { accounts } from "../db/schemas/accounting";
import { createJournalVoucher, voidJournalVoucher } from "../accounting/journal-service";
import { recordInwardStock, recordOutwardStock } from "../inventory/stock-service";
import type { PurchaseAndSaleDocType } from "$lib/enums/documents";

export interface CreatePurchaseLineInput {
  productId?: string | null;
  serviceId?: string | null;
  accountId?: string | null;
  taxId?: string | null;
  price: number; // in lowest currency units (paise)
  quantity: number;
  discountPercent?: number; // basis points (e.g. 500 = 5%)
  discountAmount?: number; // paise
  description?: string | null;
}

export interface CreatePurchaseDocInput {
  organizationId: string;
  vendorId: string;
  vendorBillingAddressId: string;
  vendorShippingAddressId: string;
  billingAddressId: string;
  shippingAddressId: string;
  warehouseId?: string | null;
  type: PurchaseAndSaleDocType;
  date: Date;
  deliveryDate?: Date | null;
  dueDate?: Date | null;
  number?: string;
  isReverseCharge?: boolean;
  isItcEligible?: boolean;
  referenceDoc?: string | null;
  referenceNum?: string | null;
  remarks?: string | null;
  parentDocId?: string | null;
  lines: CreatePurchaseLineInput[];
}

const docPrefixMap: Record<string, string> = {
  QUOTATION: "PQ",
  ORDER: "PO",
  INVOICE: "PINV",
  RETURN: "PR",
};

export async function getNextPurchaseDocNumber(
  organizationId: string,
  type: PurchaseAndSaleDocType,
): Promise<string> {
  const prefix = docPrefixMap[type] ?? "PUR";
  const year = new Date().getFullYear();
  const searchPattern = `${prefix}-${year}-%`;

  const lastDocs = await db
    .select({ number: purchaseDocs.number })
    .from(purchaseDocs)
    .where(
      and(
        eq(purchaseDocs.organizationId, organizationId),
        eq(purchaseDocs.type, type),
        sql`${purchaseDocs.number} LIKE ${searchPattern}`,
      ),
    )
    .orderBy(desc(purchaseDocs.number))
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
 * Create a new Purchase document (Quotation, Order, Invoice, Return)
 */
export async function createPurchaseDocument(
  input: CreatePurchaseDocInput,
): Promise<{ doc: PurchaseDoc; lines: PurchaseDocLineItem[] }> {
  if (input.lines.length === 0) {
    throw new Error("A purchase document must have at least one line item.");
  }

  const number =
    input.number ||
    (await getNextPurchaseDocNumber(input.organizationId, input.type));

  const [doc] = await db
    .insert(purchaseDocs)
    .values({
      organizationId: input.organizationId,
      vendorId: input.vendorId,
      vendorBillingAddressId: input.vendorBillingAddressId,
      vendorShippingAddressId: input.vendorShippingAddressId,
      billingAddressId: input.billingAddressId,
      shippingAddressId: input.shippingAddressId,
      warehouseId: input.warehouseId ?? null,
      parentDocId: input.parentDocId ?? null,
      type: input.type,
      number,
      status: "DRAFT",
      date: input.date,
      deliveryDate: input.deliveryDate ?? null,
      dueDate: input.dueDate ?? null,
      isReverseCharge: input.isReverseCharge ?? false,
      isItcEligible: input.isItcEligible ?? true,
      referenceDoc: input.referenceDoc ?? null,
      referenceNum: input.referenceNum ?? null,
      remarks: input.remarks ?? null,
    })
    .returning();

  const linesToInsert = input.lines.map((l, index) => ({
    purchaseDocId: doc.id,
    lineNumber: index + 1,
    productId: l.productId ?? null,
    serviceId: l.serviceId ?? null,
    warehouseId: input.warehouseId ?? null,
    accountId: l.accountId ?? null,
    taxId: l.taxId ?? null,
    price: l.price,
    quantity: l.quantity,
    discountPercent: l.discountPercent ?? 0,
    discountAmount: l.discountAmount ?? 0,
    description: l.description ?? null,
  }));

  const insertedLines = await db
    .insert(purchaseDocLineItems)
    .values(linesToInsert)
    .returning();

  return { doc, lines: insertedLines };
}

/**
 * Post a purchase invoice:
 * 1. Creates balanced double-entry accounting journal (Credit Vendor, Debit Inventory/Expense, Debit Input GST).
 * 2. Inwards inventory for all physical product lines into the selected warehouse.
 */
export async function postPurchaseInvoice(
  purchaseDocId: string,
  organizationId: string,
  postedBy?: string,
): Promise<PurchaseDoc> {
  const [doc] = await db
    .select()
    .from(purchaseDocs)
    .where(
      and(
        eq(purchaseDocs.id, purchaseDocId),
        eq(purchaseDocs.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!doc) throw new Error("Purchase invoice not found.");
  if (doc.type !== "INVOICE") {
    throw new Error("Only purchase documents of type INVOICE can be posted.");
  }
  if (doc.status === "POSTED") return doc;
  if (doc.status === "VOID" || doc.status === "CANCELLED") {
    throw new Error("Cannot post a cancelled or voided invoice.");
  }

  // Fetch vendor details
  const [vendor] = await db
    .select()
    .from(vendors)
    .where(eq(vendors.id, doc.vendorId))
    .limit(1);

  if (!vendor || !vendor.accountId) {
    throw new Error(
      "Vendor does not have a linked accounts payable ledger account.",
    );
  }

  // Fetch lines
  const lines = await db
    .select()
    .from(purchaseDocLineItems)
    .where(eq(purchaseDocLineItems.purchaseDocId, doc.id));

  if (lines.length === 0) {
    throw new Error("Invoice has no line items.");
  }

  // Calculate totals and accounting entries
  let totalBaseAmount = 0;
  let totalTaxAmount = 0;
  const journalLines: {
    accountId: string;
    entryType: "DEBIT" | "CREDIT";
    amount: number;
    remarks: string;
  }[] = [];

  // 1. Group expense/inventory lines
  for (const line of lines) {
    const lineNet = line.price * line.quantity - line.discountAmount;
    totalBaseAmount += lineNet;

    // Determine debit account for the line
    let debitAccountId = line.accountId;
    if (!debitAccountId) {
      // Find fallback inventory or purchase expense account
      const [fallback] = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.organizationId, organizationId),
            eq(
              accounts.subType,
              line.productId ? "INVENTORY" : "COST_OF_GOODS_SOLD",
            ),
          ),
        )
        .limit(1);
      debitAccountId = fallback?.id;
    }

    if (!debitAccountId) {
      throw new Error("Unable to resolve debit ledger account for line item.");
    }

    journalLines.push({
      accountId: debitAccountId,
      entryType: "DEBIT",
      amount: lineNet,
      remarks: line.description || `Purchase of goods/services on ${doc.number}`,
    });

    // 2. Calculate line tax and map to Input GST components
    if (line.taxId) {
      const [taxRecord] = await db
        .select()
        .from(taxes)
        .where(eq(taxes.id, line.taxId))
        .limit(1);

      if (taxRecord && taxRecord.rateBps > 0) {
        const lineTax = Math.round((lineNet * taxRecord.rateBps) / 10000);
        totalTaxAmount += lineTax;

        // Query tax components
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
                entryType: "DEBIT",
                amount: compTax,
                remarks: `Input ${comp.name} on ${doc.number}`,
              });
            }
          }
        }
      }
    }
  }

  const grandTotal = totalBaseAmount + totalTaxAmount;

  // Credit Vendor Payable Account for total invoice amount
  journalLines.push({
    accountId: vendor.accountId,
    entryType: "CREDIT",
    amount: grandTotal,
    remarks: `Bill payable to ${vendor.name} for invoice ${doc.number}`,
  });

  // Post Journal Voucher
  const { journal } = await createJournalVoucher({
    organizationId,
    type: "PURCHASE",
    date: doc.date,
    narration: `Purchase Invoice #${doc.number} from ${vendor.name}`,
    referenceDoc: doc.number,
    referenceDocId: doc.id,
    lines: journalLines,
    postImmediately: true,
  });

  // Inward physical stock into selected warehouse
  if (doc.warehouseId) {
    for (const line of lines) {
      if (line.productId) {
        await recordInwardStock({
          organizationId,
          productId: line.productId,
          warehouseId: doc.warehouseId,
          quantity: line.quantity,
          unitPrice: line.price,
          movementType: "PURCHASE",
          journalId: journal.id,
          notes: `Inward from Purchase Invoice #${doc.number}`,
        });
      }
    }
  }

  // Update invoice status to POSTED
  const [postedDoc] = await db
    .update(purchaseDocs)
    .set({
      status: "POSTED",
      postedAt: new Date(),
      postedBy: postedBy ?? null,
      journalId: journal.id,
    })
    .where(eq(purchaseDocs.id, doc.id))
    .returning();

  return postedDoc;
}

/**
 * Update an existing DRAFT purchase document and replace its line items.
 */
export async function updatePurchaseDocument(
  purchaseDocId: string,
  organizationId: string,
  input: Omit<CreatePurchaseDocInput, "organizationId" | "number">,
): Promise<{ doc: PurchaseDoc; lines: PurchaseDocLineItem[] }> {
  const [existing] = await db
    .select()
    .from(purchaseDocs)
    .where(
      and(
        eq(purchaseDocs.id, purchaseDocId),
        eq(purchaseDocs.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!existing) throw new Error("Purchase document not found.");
  if (existing.status !== "DRAFT") {
    throw new Error("Only DRAFT purchase documents can be edited.");
  }
  if (input.lines.length === 0) {
    throw new Error("A purchase document must have at least one line item.");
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
    .update(purchaseDocs)
    .set({
      vendorId: input.vendorId,
      vendorBillingAddressId: input.vendorBillingAddressId,
      vendorShippingAddressId: input.vendorShippingAddressId,
      billingAddressId: input.billingAddressId,
      shippingAddressId: input.shippingAddressId,
      warehouseId: input.warehouseId ?? null,
      type: input.type,
      date: input.date,
      deliveryDate: input.deliveryDate ?? null,
      dueDate: input.dueDate ?? null,
      isReverseCharge: input.isReverseCharge ?? false,
      isItcEligible: input.isItcEligible ?? true,
      referenceDoc: input.referenceDoc ?? null,
      referenceNum: input.referenceNum ?? null,
      remarks: input.remarks ?? null,
    })
    .where(eq(purchaseDocs.id, purchaseDocId))
    .returning();

  await db
    .delete(purchaseDocLineItems)
    .where(eq(purchaseDocLineItems.purchaseDocId, purchaseDocId));

  const linesToInsert = input.lines.map((l, index) => ({
    purchaseDocId,
    lineNumber: index + 1,
    productId: l.productId ?? null,
    serviceId: l.serviceId ?? null,
    warehouseId: input.warehouseId ?? null,
    accountId: l.accountId ?? null,
    taxId: l.taxId ?? null,
    price: l.price,
    quantity: l.quantity,
    discountPercent: l.discountPercent ?? 0,
    discountAmount: l.discountAmount ?? 0,
    description: l.description ?? null,
  }));

  const insertedLines = await db
    .insert(purchaseDocLineItems)
    .values(linesToInsert)
    .returning();

  return { doc: updatedDoc, lines: insertedLines };
}

/**
 * Cancel a DRAFT purchase document (CANCELLED) or Void a POSTED purchase document (VOID),
 * reversing its GL journal and inward inventory movements when posted.
 */
export async function cancelOrVoidPurchaseDocument(
  purchaseDocId: string,
  organizationId: string,
  reason?: string,
): Promise<PurchaseDoc> {
  const [doc] = await db
    .select()
    .from(purchaseDocs)
    .where(
      and(
        eq(purchaseDocs.id, purchaseDocId),
        eq(purchaseDocs.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!doc) throw new Error("Purchase document not found.");
  if (doc.status === "VOID" || doc.status === "CANCELLED") {
    throw new Error("Purchase document is already cancelled or voided.");
  }

  const trimmedReason = reason?.trim() || null;

  if (doc.status === "DRAFT") {
    const [cancelledDoc] = await db
      .update(purchaseDocs)
      .set({
        status: "CANCELLED",
        voidedAt: new Date(),
        voidReason: trimmedReason || "Cancelled by user",
      })
      .where(eq(purchaseDocs.id, doc.id))
      .returning();
    return cancelledDoc;
  }

  if (doc.journalId) {
    await voidJournalVoucher(
      doc.journalId,
      organizationId,
      trimmedReason || `Voided purchase ${doc.type.toLowerCase()} #${doc.number}`,
    );
  }

  if (doc.warehouseId && doc.type === "INVOICE") {
    const lines = await db
      .select()
      .from(purchaseDocLineItems)
      .where(eq(purchaseDocLineItems.purchaseDocId, doc.id));

    for (const line of lines) {
      if (line.productId) {
        await recordOutwardStock({
          organizationId,
          productId: line.productId,
          warehouseId: doc.warehouseId,
          quantity: line.quantity,
          movementType: "STOCK_ADJUSTMENT",
          notes: `Stock reversal for voided Purchase Invoice #${doc.number}`,
        });
      }
    }
  }

  const [voidedDoc] = await db
    .update(purchaseDocs)
    .set({
      status: "VOID",
      voidedAt: new Date(),
      voidReason: trimmedReason || "Voided by user",
    })
    .where(eq(purchaseDocs.id, doc.id))
    .returning();

  return voidedDoc;
}
