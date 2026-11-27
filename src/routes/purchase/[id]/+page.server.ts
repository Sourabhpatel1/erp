import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc, inArray } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  purchaseDocs,
  purchaseDocLineItems,
} from "$lib/server/db/schemas/purchase";
import { vendors, vendorAddresses } from "$lib/server/db/schemas/parties";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";
import { products, services, warehouses, units } from "$lib/server/db/schemas/inventories";
import { taxes, taxComponents } from "$lib/server/db/schemas/taxes";
import { journals } from "$lib/server/db/schemas/accounting";
import { postPurchaseInvoice, cancelOrVoidPurchaseDocument } from "$lib/server/purchase/purchase-service";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;
  const docId = params.id;

  const [doc] = await db
    .select({
      id: purchaseDocs.id,
      number: purchaseDocs.number,
      type: purchaseDocs.type,
      status: purchaseDocs.status,
      date: purchaseDocs.date,
      deliveryDate: purchaseDocs.deliveryDate,
      dueDate: purchaseDocs.dueDate,
      isReverseCharge: purchaseDocs.isReverseCharge,
      isItcEligible: purchaseDocs.isItcEligible,
      referenceDoc: purchaseDocs.referenceDoc,
      referenceNum: purchaseDocs.referenceNum,
      remarks: purchaseDocs.remarks,
      journalId: purchaseDocs.journalId,
      warehouseId: purchaseDocs.warehouseId,
      vendorId: purchaseDocs.vendorId,
      vendorBillingAddressId: purchaseDocs.vendorBillingAddressId,
      vendorShippingAddressId: purchaseDocs.vendorShippingAddressId,
      billingAddressId: purchaseDocs.billingAddressId,
      shippingAddressId: purchaseDocs.shippingAddressId,
      createdAt: purchaseDocs.createdAt,
      postedAt: purchaseDocs.postedAt,
      voidedAt: purchaseDocs.voidedAt,
      voidReason: purchaseDocs.voidReason,
      vendorName: vendors.name,
      vendorGstin: vendors.gstin,
      vendorCode: vendors.code,
      warehouseName: warehouses.name,
      journalNumber: journals.number,
    })
    .from(purchaseDocs)
    .innerJoin(vendors, eq(purchaseDocs.vendorId, vendors.id))
    .leftJoin(warehouses, eq(purchaseDocs.warehouseId, warehouses.id))
    .leftJoin(journals, eq(purchaseDocs.journalId, journals.id))
    .where(
      and(
        eq(purchaseDocs.id, docId),
        eq(purchaseDocs.organizationId, orgId),
      ),
    )
    .limit(1);

  if (!doc) {
    throw error(404, "Purchase document not found.");
  }

  // Fetch line items
  const lines = await db
    .select({
      id: purchaseDocLineItems.id,
      lineNumber: purchaseDocLineItems.lineNumber,
      productId: purchaseDocLineItems.productId,
      productName: products.name,
      productSku: products.sku,
      unitAbbr: units.abbr,
      serviceId: purchaseDocLineItems.serviceId,
      serviceName: services.name,
      serviceSac: services.sacCode,
      price: purchaseDocLineItems.price,
      quantity: purchaseDocLineItems.quantity,
      discountPercent: purchaseDocLineItems.discountPercent,
      discountAmount: purchaseDocLineItems.discountAmount,
      description: purchaseDocLineItems.description,
      taxId: purchaseDocLineItems.taxId,
      taxName: taxes.name,
      taxRateBps: taxes.rateBps,
    })
    .from(purchaseDocLineItems)
    .leftJoin(products, eq(purchaseDocLineItems.productId, products.id))
    .leftJoin(units, eq(products.unitId, units.id))
    .leftJoin(services, eq(purchaseDocLineItems.serviceId, services.id))
    .leftJoin(taxes, eq(purchaseDocLineItems.taxId, taxes.id))
    .where(eq(purchaseDocLineItems.purchaseDocId, doc.id))
    .orderBy(purchaseDocLineItems.lineNumber);

  const taxIds = [...new Set(lines.map((l) => l.taxId).filter((id): id is string => Boolean(id)))];
  const compRows =
    taxIds.length > 0
      ? await db
          .select()
          .from(taxComponents)
          .where(inArray(taxComponents.taxId, taxIds))
          .orderBy(asc(taxComponents.sortOrder))
      : [];

  const [allVendAddrs, allOrgAddrs] = await Promise.all([
    db.select().from(vendorAddresses).where(eq(vendorAddresses.vendorId, doc.vendorId)),
    db.select().from(organizationAddresses).where(eq(organizationAddresses.organizationId, orgId)),
  ]);

  const vendorBillingAddress =
    allVendAddrs.find((a) => a.id === doc.vendorBillingAddressId) ??
    allVendAddrs.find((a) => a.isDefault) ??
    allVendAddrs[0] ??
    null;

  const vendorShippingAddress =
    allVendAddrs.find((a) => a.id === doc.vendorShippingAddressId) ??
    vendorBillingAddress;

  const orgBillingAddress =
    allOrgAddrs.find((a) => a.id === doc.billingAddressId) ??
    allOrgAddrs.find((a) => a.isDefault) ??
    allOrgAddrs[0] ??
    null;

  const orgShippingAddress =
    allOrgAddrs.find((a) => a.id === doc.shippingAddressId) ??
    orgBillingAddress;

  const isInterState = Boolean(
    vendorBillingAddress?.state &&
      orgBillingAddress?.state &&
      vendorBillingAddress.state !== orgBillingAddress.state
  );

  return {
    doc,
    lines,
    taxComponents: compRows,
    isInterState,
    vendorBillingAddress,
    vendorShippingAddress,
    orgBillingAddress,
    orgShippingAddress,
    organization: locals.org,
  };
};

export const actions: Actions = {
  postInvoice: async ({ params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    try {
      await postPurchaseInvoice(
        params.id,
        locals.org.id,
        locals.user?.id,
      );
      return { success: true, message: "Purchase invoice posted to General Ledger and stock inward recorded." };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to post purchase invoice.";
      return fail(400, { error: message });
    }
  },
  cancelOrVoid: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });
    const formData = await request.formData();
    const reason = String(formData.get("reason") || "").trim();

    try {
      const updated = await cancelOrVoidPurchaseDocument(
        params.id,
        locals.org.id,
        reason,
      );
      return {
        success: true,
        message:
          updated.status === "CANCELLED"
            ? "Purchase draft document cancelled."
            : "Purchase document voided and accounting/stock entries reversed.",
      };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to cancel/void purchase document.";
      return fail(400, { error: message });
    }
  },
};
