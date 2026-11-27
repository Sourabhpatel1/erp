import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc, inArray } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { purchaseDocs, purchaseDocLineItems } from "$lib/server/db/schemas/purchase";
import { vendors, vendorAddresses, vendorContacts } from "$lib/server/db/schemas/parties";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";
import { products, services, warehouses } from "$lib/server/db/schemas/inventories";
import { taxes, taxComponents } from "$lib/server/db/schemas/taxes";
import {
  updatePurchaseDocument,
  postPurchaseInvoice,
  type CreatePurchaseLineInput,
} from "$lib/server/purchase/purchase-service";
import type { PurchaseAndSaleDocType } from "$lib/enums/documents";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [doc] = await db
    .select()
    .from(purchaseDocs)
    .where(and(eq(purchaseDocs.id, params.id), eq(purchaseDocs.organizationId, orgId)))
    .limit(1);

  if (!doc) {
    throw error(404, "Purchase document not found.");
  }

  if (doc.status !== "DRAFT") {
    throw redirect(303, `/purchase/${doc.id}`);
  }

  const [
    docLines,
    orgVendors,
    allVendAddresses,
    allVendContacts,
    orgProducts,
    orgServices,
    orgTaxes,
    orgWarehouses,
    orgAddrs,
  ] = await Promise.all([
    db
      .select()
      .from(purchaseDocLineItems)
      .where(eq(purchaseDocLineItems.purchaseDocId, doc.id))
      .orderBy(asc(purchaseDocLineItems.lineNumber)),
    db
      .select({ id: vendors.id, name: vendors.name, gstin: vendors.gstin })
      .from(vendors)
      .where(eq(vendors.organizationId, orgId))
      .orderBy(asc(vendors.name)),
    db.select().from(vendorAddresses),
    db.select().from(vendorContacts),
    db
      .select({ id: products.id, name: products.name, sku: products.sku })
      .from(products)
      .where(eq(products.organizationId, orgId))
      .orderBy(asc(products.name)),
    db
      .select({ id: services.id, name: services.name, sacCode: services.sacCode })
      .from(services)
      .where(eq(services.organizationId, orgId))
      .orderBy(asc(services.name)),
    db
      .select({ id: taxes.id, name: taxes.name, rateBps: taxes.rateBps })
      .from(taxes)
      .where(eq(taxes.organizationId, orgId))
      .orderBy(asc(taxes.rateBps)),
    db
      .select({ id: warehouses.id, name: warehouses.name })
      .from(warehouses)
      .where(eq(warehouses.organizationId, orgId))
      .orderBy(asc(warehouses.name)),
    db
      .select()
      .from(organizationAddresses)
      .where(eq(organizationAddresses.organizationId, orgId)),
  ]);

  const vendorsWithDetails = orgVendors.map((v) => ({
    ...v,
    addresses: allVendAddresses
      .filter((a) => a.vendorId === v.id)
      .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)),
    contacts: allVendContacts
      .filter((c) => c.vendorId === v.id)
      .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)),
  }));

  const sortedOrgAddresses = orgAddrs.sort(
    (a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0),
  );

  const orgTaxIds = orgTaxes.map((t) => t.id);
  const orgTaxComponents =
    orgTaxIds.length > 0
      ? await db
          .select()
          .from(taxComponents)
          .where(inArray(taxComponents.taxId, orgTaxIds))
          .orderBy(asc(taxComponents.sortOrder))
      : [];

  return {
    doc,
    docLines,
    vendors: vendorsWithDetails,
    products: orgProducts,
    services: orgServices,
    taxes: orgTaxes,
    taxComponents: orgTaxComponents,
    warehouses: orgWarehouses,
    orgAddresses: sortedOrgAddresses,
  };
};

export const actions: Actions = {
  update: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const vendorId = String(formData.get("vendorId") || "");
    const warehouseId = String(formData.get("warehouseId") || "").trim() || null;
    const type = String(formData.get("type") || "INVOICE") as PurchaseAndSaleDocType;
    const dateStr = String(formData.get("date") || "");
    const dueDateStr = String(formData.get("dueDate") || "").trim();
    const referenceNum = String(formData.get("referenceNum") || "").trim() || null;
    const remarks = String(formData.get("remarks") || "").trim() || null;
    const isReverseCharge = formData.get("isReverseCharge") === "true";
    const isItcEligible = formData.get("isItcEligible") !== "false";
    const postImmediately = formData.get("postImmediately") === "true";
    const rawLinesJson = String(formData.get("lines") || "[]");

    let vendorBillingAddressId = String(formData.get("vendorBillingAddressId") || "").trim();
    let vendorShippingAddressId = String(formData.get("vendorShippingAddressId") || "").trim();
    let orgBillingAddressId = String(formData.get("orgBillingAddressId") || "").trim();
    let orgShippingAddressId = String(formData.get("orgShippingAddressId") || "").trim();

    if (!vendorId) return fail(400, { error: "Please select a vendor." });
    if (!dateStr) return fail(400, { error: "Please provide a document date." });

    if (!vendorBillingAddressId) {
      const [vendAddr] = await db
        .select({ id: vendorAddresses.id })
        .from(vendorAddresses)
        .where(eq(vendorAddresses.vendorId, vendorId))
        .limit(1);
      if (!vendAddr) return fail(400, { error: "Vendor billing address is required." });
      vendorBillingAddressId = vendAddr.id;
    }
    if (!vendorShippingAddressId) {
      vendorShippingAddressId = vendorBillingAddressId;
    }

    if (!orgBillingAddressId) {
      const [orgAddr] = await db
        .select({ id: organizationAddresses.id })
        .from(organizationAddresses)
        .where(eq(organizationAddresses.organizationId, locals.org.id))
        .limit(1);
      if (!orgAddr) return fail(400, { error: "Organization billing address is required." });
      orgBillingAddressId = orgAddr.id;
    }
    if (!orgShippingAddressId) {
      orgShippingAddressId = orgBillingAddressId;
    }

    let parsedLines: {
      itemKind: "PRODUCT" | "SERVICE";
      itemId: string;
      quantity: number;
      price: number;
      taxId?: string;
      discountPercent?: number;
      description?: string;
    }[] = [];

    try {
      parsedLines = JSON.parse(rawLinesJson);
    } catch {
      return fail(400, { error: "Invalid line items payload." });
    }

    if (!Array.isArray(parsedLines) || parsedLines.length === 0) {
      return fail(400, { error: "At least one line item is required." });
    }

    const lines: CreatePurchaseLineInput[] = parsedLines.map((l) => {
      const pricePaise = Math.round(Number(l.price || 0) * 100);
      const qty = parseInt(String(l.quantity || "1"), 10);
      const discountBps = Math.round(Number(l.discountPercent || 0) * 100);
      const discountAmt = Math.round((pricePaise * qty * discountBps) / 10000);

      return {
        productId: l.itemKind === "PRODUCT" ? l.itemId : null,
        serviceId: l.itemKind === "SERVICE" ? l.itemId : null,
        taxId: l.taxId || null,
        price: pricePaise,
        quantity: qty,
        discountPercent: discountBps,
        discountAmount: discountAmt,
        description: l.description?.trim() || null,
      };
    });

    try {
      await updatePurchaseDocument(params.id, locals.org.id, {
        vendorId,
        vendorBillingAddressId,
        vendorShippingAddressId,
        billingAddressId: orgBillingAddressId,
        shippingAddressId: orgShippingAddressId,
        warehouseId,
        type,
        date: new Date(dateStr),
        dueDate: dueDateStr ? new Date(dueDateStr) : null,
        isReverseCharge,
        isItcEligible,
        referenceNum,
        remarks,
        lines,
      });

      if (postImmediately && type === "INVOICE") {
        await postPurchaseInvoice(params.id, locals.org.id, locals.user?.id);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to update purchase document.";
      return fail(400, { error: message });
    }

    throw redirect(303, `/purchase/${params.id}`);
  },
};
