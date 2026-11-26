import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc, inArray } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { vendors, vendorAddresses, vendorContacts } from "$lib/server/db/schemas/parties";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";
import { warehouses, products, services } from "$lib/server/db/schemas/inventories";
import { taxes, taxComponents } from "$lib/server/db/schemas/taxes";
import {
  createPurchaseDocument,
  postPurchaseInvoice,
  getNextPurchaseDocNumber,
  type CreatePurchaseLineInput,
} from "$lib/server/purchase/purchase-service";
import { purchaseAndSaleDocTypes, type PurchaseAndSaleDocType } from "$lib/enums/documents";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [
    orgVendors,
    allVendorAddrs,
    allVendorContacts,
    orgAddrs,
    orgWarehouses,
    orgProducts,
    orgServices,
    orgTaxes,
  ] = await Promise.all([
    db.select().from(vendors).where(eq(vendors.organizationId, orgId)).orderBy(asc(vendors.name)),
    db.select().from(vendorAddresses),
    db.select().from(vendorContacts),
    db.select().from(organizationAddresses).where(eq(organizationAddresses.organizationId, orgId)),
    db.select().from(warehouses).where(eq(warehouses.organizationId, orgId)).orderBy(asc(warehouses.name)),
    db.select().from(products).where(eq(products.organizationId, orgId)).orderBy(asc(products.name)),
    db.select().from(services).where(eq(services.organizationId, orgId)).orderBy(asc(services.name)),
    db.select().from(taxes).where(eq(taxes.organizationId, orgId)).orderBy(asc(taxes.name)),
  ]);

  const vendorsWithDetails = orgVendors.map((v) => ({
    ...v,
    addresses: allVendorAddrs
      .filter((a) => a.vendorId === v.id)
      .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)),
    contacts: allVendorContacts
      .filter((c) => c.vendorId === v.id)
      .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)),
  }));

  const sortedOrgAddresses = orgAddrs.sort(
    (a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)
  );

  const suggestedNumber = await getNextPurchaseDocNumber(orgId, "INVOICE");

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
    vendors: vendorsWithDetails,
    orgAddresses: sortedOrgAddresses,
    warehouses: orgWarehouses,
    products: orgProducts,
    services: orgServices,
    taxes: orgTaxes,
    taxComponents: orgTaxComponents,
    docTypes: purchaseAndSaleDocTypes,
    suggestedNumber,
  };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    if (!locals.org || !locals.user) {
      return fail(400, { error: "Unauthorized" });
    }

    const formData = await request.formData();
    const type = String(formData.get("type") || "INVOICE") as PurchaseAndSaleDocType;
    const vendorId = String(formData.get("vendorId") || "").trim();
    const warehouseId = String(formData.get("warehouseId") || "").trim() || null;
    const dateStr = String(formData.get("date") || "");
    const dueDateStr = String(formData.get("dueDate") || "");
    const number = String(formData.get("number") || "").trim();
    const referenceDoc = String(formData.get("referenceDoc") || "").trim() || null;
    const remarks = String(formData.get("remarks") || "").trim() || null;
    const isReverseCharge = formData.get("isReverseCharge") === "on";
    const isItcEligible = formData.get("isItcEligible") === "on";
    const postImmediately = formData.get("postImmediately") === "true";
    const rawLinesJson = String(formData.get("linesJson") || "[]");

    let vendorBillingAddressId = String(formData.get("vendorBillingAddressId") || "").trim();
    let vendorShippingAddressId = String(formData.get("vendorShippingAddressId") || "").trim();
    let orgBillingAddressId = String(formData.get("orgBillingAddressId") || "").trim();
    let orgShippingAddressId = String(formData.get("orgShippingAddressId") || "").trim();

    if (!vendorId) {
      return fail(400, { error: "Please select a vendor." });
    }

    // Resolve vendor address
    if (!vendorBillingAddressId) {
      const [vendorAddr] = await db
        .select({ id: vendorAddresses.id })
        .from(vendorAddresses)
        .where(eq(vendorAddresses.vendorId, vendorId))
        .limit(1);

      if (vendorAddr) {
        vendorBillingAddressId = vendorAddr.id;
      } else {
        const [createdAddr] = await db
          .insert(vendorAddresses)
          .values({
            vendorId,
            title: "Default Billing Address",
            address: "Vendor Registered Office",
            state: "Maharashtra",
            district: "Mumbai Suburban",
            city: "Mumbai",
            postalCode: "400001",
            isDefault: true,
          })
          .returning();
        vendorBillingAddressId = createdAddr.id;
      }
    }

    if (!vendorShippingAddressId) {
      vendorShippingAddressId = vendorBillingAddressId;
    }

    // Resolve organization address
    if (!orgBillingAddressId) {
      const [orgAddr] = await db
        .select({ id: organizationAddresses.id })
        .from(organizationAddresses)
        .where(eq(organizationAddresses.organizationId, locals.org.id))
        .limit(1);

      if (orgAddr) {
        orgBillingAddressId = orgAddr.id;
      } else {
        const [createdOrgAddr] = await db
          .insert(organizationAddresses)
          .values({
            organizationId: locals.org.id,
            title: "Principal Place of Business",
            address: "Corporate Headquarters",
            state: "Maharashtra",
            district: "Mumbai Suburban",
            city: "Mumbai",
            postalCode: "400001",
            isDefault: true,
          })
          .returning();
        orgBillingAddressId = createdOrgAddr.id;
      }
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
      if (!Array.isArray(parsedLines) || parsedLines.length === 0) {
        return fail(400, { error: "Please add at least one line item." });
      }
    } catch {
      return fail(400, { error: "Invalid line items format." });
    }

    const lines: CreatePurchaseLineInput[] = parsedLines.map((l) => ({
      productId: l.itemKind === "PRODUCT" ? l.itemId : null,
      serviceId: l.itemKind === "SERVICE" ? l.itemId : null,
      quantity: Number(l.quantity) || 1,
      price: Math.round(Number(l.price) * 100), // convert to paise
      taxId: l.taxId || null,
      discountPercent: Math.round((Number(l.discountPercent) || 0) * 100),
      discountAmount: 0,
      description: l.description || null,
    }));

    let createdDocId: string;
    try {
      const { doc } = await createPurchaseDocument({
        organizationId: locals.org.id,
        vendorId,
        vendorBillingAddressId,
        vendorShippingAddressId,
        billingAddressId: orgBillingAddressId,
        shippingAddressId: orgShippingAddressId,
        warehouseId,
        type,
        date: dateStr ? new Date(dateStr) : new Date(),
        dueDate: dueDateStr ? new Date(dueDateStr) : null,
        number: number || undefined,
        isReverseCharge,
        isItcEligible,
        referenceDoc,
        remarks,
        lines,
      });

      createdDocId = doc.id;

      if (postImmediately && type === "INVOICE") {
        await postPurchaseInvoice(doc.id, locals.org.id, locals.user.id);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to record purchase document.";
      return fail(400, { error: message });
    }

    throw redirect(303, `/purchase/${createdDocId}`);
  },
};
