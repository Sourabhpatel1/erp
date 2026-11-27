import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc, inArray } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  salesDocs,
  salesDocLineItems,
} from "$lib/server/db/schemas/sales";
import { customers, customerAddresses } from "$lib/server/db/schemas/parties";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";
import { products, services, warehouses, units } from "$lib/server/db/schemas/inventories";
import { taxes, taxComponents } from "$lib/server/db/schemas/taxes";
import { journals } from "$lib/server/db/schemas/accounting";
import { postSalesInvoice, cancelOrVoidSalesDocument } from "$lib/server/sales/sales-service";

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
      journalId: salesDocs.journalId,
      warehouseId: salesDocs.warehouseId,
      customerId: salesDocs.customerId,
      customerBillingAddressId: salesDocs.customerBillingAddressId,
      customerShippingAddressId: salesDocs.customerShippingAddressId,
      billingAddressId: salesDocs.billingAddressId,
      shippingAddressId: salesDocs.shippingAddressId,
      createdAt: salesDocs.createdAt,
      postedAt: salesDocs.postedAt,
      voidedAt: salesDocs.voidedAt,
      voidReason: salesDocs.voidReason,
      customerName: customers.name,
      customerGstin: customers.gstin,
      customerCode: customers.code,
      warehouseName: warehouses.name,
      journalNumber: journals.number,
    })
    .from(salesDocs)
    .innerJoin(customers, eq(salesDocs.customerId, customers.id))
    .leftJoin(warehouses, eq(salesDocs.warehouseId, warehouses.id))
    .leftJoin(journals, eq(salesDocs.journalId, journals.id))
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

  // Fetch line items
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

  const taxIds = [...new Set(lines.map((l) => l.taxId).filter((id): id is string => Boolean(id)))];
  const compRows =
    taxIds.length > 0
      ? await db
          .select()
          .from(taxComponents)
          .where(inArray(taxComponents.taxId, taxIds))
          .orderBy(asc(taxComponents.sortOrder))
      : [];

  const [allCustAddrs, allOrgAddrs] = await Promise.all([
    db.select().from(customerAddresses).where(eq(customerAddresses.customerId, doc.customerId)),
    db.select().from(organizationAddresses).where(eq(organizationAddresses.organizationId, orgId)),
  ]);

  const customerBillingAddress =
    allCustAddrs.find((a) => a.id === doc.customerBillingAddressId) ??
    allCustAddrs.find((a) => a.isDefault) ??
    allCustAddrs[0] ??
    null;

  const customerShippingAddress =
    allCustAddrs.find((a) => a.id === doc.customerShippingAddressId) ??
    customerBillingAddress;

  const orgBillingAddress =
    allOrgAddrs.find((a) => a.id === doc.billingAddressId) ??
    allOrgAddrs.find((a) => a.isDefault) ??
    allOrgAddrs[0] ??
    null;

  const orgShippingAddress =
    allOrgAddrs.find((a) => a.id === doc.shippingAddressId) ??
    orgBillingAddress;

  const isInterState = Boolean(
    customerBillingAddress?.state &&
      orgBillingAddress?.state &&
      customerBillingAddress.state !== orgBillingAddress.state
  );

  return {
    doc,
    lines,
    taxComponents: compRows,
    isInterState,
    customerBillingAddress,
    customerShippingAddress,
    orgBillingAddress,
    orgShippingAddress,
    organization: locals.org,
  };
};

export const actions: Actions = {
  postInvoice: async ({ params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    try {
      await postSalesInvoice(
        params.id,
        locals.org.id,
        locals.user?.id,
      );
      return { success: true, message: "Sales tax invoice posted to General Ledger and inventory dispatch recorded." };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to post sales invoice.";
      return fail(400, { error: message });
    }
  },
  cancelOrVoid: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });
    const formData = await request.formData();
    const reason = String(formData.get("reason") || "").trim();

    try {
      const updated = await cancelOrVoidSalesDocument(
        params.id,
        locals.org.id,
        reason,
      );
      return {
        success: true,
        message:
          updated.status === "CANCELLED"
            ? "Sales draft document cancelled."
            : "Sales document voided and accounting/stock entries reversed.",
      };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to cancel/void sales document.";
      return fail(400, { error: message });
    }
  },
};
