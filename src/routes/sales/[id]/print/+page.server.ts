import { error, redirect } from "@sveltejs/kit";
import { eq, and, asc, inArray } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { salesDocs, salesDocLineItems } from "$lib/server/db/schemas/sales";
import { customers, customerAddresses } from "$lib/server/db/schemas/parties";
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
      id: salesDocs.id,
      number: salesDocs.number,
      type: salesDocs.type,
      status: salesDocs.status,
      date: salesDocs.date,
      deliveryDate: salesDocs.deliveryDate,
      dueDate: salesDocs.dueDate,
      isReverseCharge: salesDocs.isReverseCharge,
      referenceDoc: salesDocs.referenceDoc,
      referenceNum: salesDocs.referenceNum,
      remarks: salesDocs.remarks,
      customerId: salesDocs.customerId,
      customerBillingAddressId: salesDocs.customerBillingAddressId,
      customerShippingAddressId: salesDocs.customerShippingAddressId,
      billingAddressId: salesDocs.billingAddressId,
      shippingAddressId: salesDocs.shippingAddressId,
      customerName: customers.name,
      customerGstin: customers.gstin,
      customerCode: customers.code,
      warehouseName: warehouses.name,
    })
    .from(salesDocs)
    .innerJoin(customers, eq(salesDocs.customerId, customers.id))
    .leftJoin(warehouses, eq(salesDocs.warehouseId, warehouses.id))
    .where(
      and(
        eq(salesDocs.id, docId),
        eq(salesDocs.organizationId, orgId),
      ),
    )
    .limit(1);

  if (!doc) {
    throw error(404, "Sales document not found.");
  }

  const lines = await db
    .select({
      id: salesDocLineItems.id,
      lineNumber: salesDocLineItems.lineNumber,
      productId: salesDocLineItems.productId,
      productName: products.name,
      productSku: products.sku,
      unitAbbr: units.abbr,
      serviceId: salesDocLineItems.serviceId,
      serviceName: services.name,
      serviceSac: services.sacCode,
      hsnOrSacCode: salesDocLineItems.hsnOrSacCode,
      price: salesDocLineItems.price,
      quantity: salesDocLineItems.quantity,
      discountPercent: salesDocLineItems.discountPercent,
      discountAmount: salesDocLineItems.discountAmount,
      description: salesDocLineItems.description,
      taxId: salesDocLineItems.taxId,
      taxName: taxes.name,
      taxRateBps: taxes.rateBps,
    })
    .from(salesDocLineItems)
    .leftJoin(products, eq(salesDocLineItems.productId, products.id))
    .leftJoin(units, eq(products.unitId, units.id))
    .leftJoin(services, eq(salesDocLineItems.serviceId, services.id))
    .leftJoin(taxes, eq(salesDocLineItems.taxId, taxes.id))
    .where(eq(salesDocLineItems.salesDocId, doc.id))
    .orderBy(salesDocLineItems.lineNumber);

  // Fetch addresses
  const allCustAddrs = await db
    .select()
    .from(customerAddresses)
    .where(eq(customerAddresses.customerId, doc.customerId));

  const billingAddr =
    allCustAddrs.find((a) => a.id === doc.customerBillingAddressId) ||
    allCustAddrs.find((a) => a.isDefault) ||
    allCustAddrs[0];

  const shippingAddr =
    allCustAddrs.find((a) => a.id === doc.customerShippingAddressId) ||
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
    customer: {
      name: doc.customerName,
      gstin: doc.customerGstin,
      code: doc.customerCode,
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
