import { error, redirect } from "@sveltejs/kit";
import { eq, and, asc, inArray } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { purchaseDocs, purchaseDocLineItems } from "$lib/server/db/schemas/purchase";
import { vendors, vendorAddresses } from "$lib/server/db/schemas/parties";
import { products, services, warehouses, units } from "$lib/server/db/schemas/inventories";
import { taxes, taxComponents } from "$lib/server/db/schemas/taxes";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";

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
      vendorId: purchaseDocs.vendorId,
      vendorBillingAddressId: purchaseDocs.vendorBillingAddressId,
      vendorShippingAddressId: purchaseDocs.vendorShippingAddressId,
      billingAddressId: purchaseDocs.billingAddressId,
      shippingAddressId: purchaseDocs.shippingAddressId,
      vendorName: vendors.name,
      vendorGstin: vendors.gstin,
      vendorCode: vendors.code,
      warehouseName: warehouses.name,
    })
    .from(purchaseDocs)
    .innerJoin(vendors, eq(purchaseDocs.vendorId, vendors.id))
    .leftJoin(warehouses, eq(purchaseDocs.warehouseId, warehouses.id))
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
      hsnOrSacCode: purchaseDocLineItems.hsnOrSacCode,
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

  const allVendorAddrs = await db
    .select()
    .from(vendorAddresses)
    .where(eq(vendorAddresses.vendorId, doc.vendorId));

  const billingAddr =
    allVendorAddrs.find((a) => a.id === doc.vendorBillingAddressId) ||
    allVendorAddrs.find((a) => a.isDefault) ||
    allVendorAddrs[0];

  const shippingAddr =
    allVendorAddrs.find((a) => a.id === doc.vendorShippingAddressId) ||
    billingAddr;

  const orgAddrs = await db
    .select()
    .from(organizationAddresses)
    .where(eq(organizationAddresses.organizationId, orgId));

  const orgDefaultAddr =
    orgAddrs.find((a) => a.id === doc.billingAddressId) ||
    orgAddrs.find((a) => a.isDefault) ||
    orgAddrs[0];

  const orgShippingAddr =
    orgAddrs.find((a) => a.id === doc.shippingAddressId) ||
    orgDefaultAddr;

  const taxIds = [...new Set(lines.map((l) => l.taxId).filter((id): id is string => Boolean(id)))];
  const compRows =
    taxIds.length > 0
      ? await db
          .select()
          .from(taxComponents)
          .where(inArray(taxComponents.taxId, taxIds))
          .orderBy(asc(taxComponents.sortOrder))
      : [];

  const isInterState = Boolean(
    billingAddr?.state && orgDefaultAddr?.state && billingAddr.state !== orgDefaultAddr.state
  );

  return {
    doc,
    lines,
    taxComponents: compRows,
    isInterState,
    vendor: {
      name: doc.vendorName,
      gstin: doc.vendorGstin,
      code: doc.vendorCode,
      billingAddress: billingAddr,
      shippingAddress: shippingAddr,
    },
    org: {
      name: locals.org.name,
      type: locals.org.type,
      gstin: locals.org.gstin,
      registrationId: locals.org.registrationId,
      address: orgDefaultAddr
        ? `${orgDefaultAddr.address}, ${orgDefaultAddr.city}, ${orgDefaultAddr.state} - ${orgDefaultAddr.postalCode}`
        : null,
      billingAddress: orgDefaultAddr ?? null,
      shippingAddress: orgShippingAddr ?? null,
      contactNumber: orgDefaultAddr?.contactNumber ?? null,
      emailAddress: orgDefaultAddr?.emailAddress ?? null,
    },
  };
};
