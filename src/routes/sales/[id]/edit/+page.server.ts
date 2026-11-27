import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc, inArray } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { salesDocs, salesDocLineItems } from "$lib/server/db/schemas/sales";
import { customers, customerAddresses, customerContacts } from "$lib/server/db/schemas/parties";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";
import { products, services, warehouses } from "$lib/server/db/schemas/inventories";
import { taxes, taxComponents } from "$lib/server/db/schemas/taxes";
import {
  updateSalesDocument,
  postSalesInvoice,
  type CreateSalesLineInput,
} from "$lib/server/sales/sales-service";
import type { PurchaseAndSaleDocType } from "$lib/enums/documents";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [doc] = await db
    .select()
    .from(salesDocs)
    .where(and(eq(salesDocs.id, params.id), eq(salesDocs.organizationId, orgId)))
    .limit(1);

  if (!doc) {
    throw error(404, "Sales document not found.");
  }

  if (doc.status !== "DRAFT") {
    throw redirect(303, `/sales/${doc.id}`);
  }

  const [
    docLines,
    orgCustomers,
    allCustAddresses,
    allCustContacts,
    orgProducts,
    orgServices,
    orgTaxes,
    orgWarehouses,
    orgAddrs,
  ] = await Promise.all([
    db
      .select()
      .from(salesDocLineItems)
      .where(eq(salesDocLineItems.salesDocId, doc.id))
      .orderBy(asc(salesDocLineItems.lineNumber)),
    db
      .select({ id: customers.id, name: customers.name, gstin: customers.gstin })
      .from(customers)
      .where(eq(customers.organizationId, orgId))
      .orderBy(asc(customers.name)),
    db.select().from(customerAddresses),
    db.select().from(customerContacts),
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

  const customersWithDetails = orgCustomers.map((cust) => ({
    ...cust,
    addresses: allCustAddresses
      .filter((a) => a.customerId === cust.id)
      .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)),
    contacts: allCustContacts
      .filter((c) => c.customerId === cust.id)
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
    customers: customersWithDetails,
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
    const customerId = String(formData.get("customerId") || "");
    const warehouseId = String(formData.get("warehouseId") || "").trim() || null;
    const type = String(formData.get("type") || "INVOICE") as PurchaseAndSaleDocType;
    const dateStr = String(formData.get("date") || "");
    const dueDateStr = String(formData.get("dueDate") || "").trim();
    const referenceNum = String(formData.get("referenceNum") || "").trim() || null;
    const remarks = String(formData.get("remarks") || "").trim() || null;
    const isReverseCharge = formData.get("isReverseCharge") === "true";
    const postImmediately = formData.get("postImmediately") === "true";
    const rawLinesJson = String(formData.get("lines") || "[]");

    let customerBillingAddressId = String(formData.get("customerBillingAddressId") || "").trim();
    let customerShippingAddressId = String(formData.get("customerShippingAddressId") || "").trim();
    let orgBillingAddressId = String(formData.get("orgBillingAddressId") || "").trim();
    let orgShippingAddressId = String(formData.get("orgShippingAddressId") || "").trim();

    if (!customerId) return fail(400, { error: "Please select a customer." });
    if (!dateStr) return fail(400, { error: "Please provide a document date." });

    if (!customerBillingAddressId) {
      const [custAddr] = await db
        .select({ id: customerAddresses.id })
        .from(customerAddresses)
        .where(eq(customerAddresses.customerId, customerId))
        .limit(1);
      if (!custAddr) return fail(400, { error: "Customer billing address is required." });
      customerBillingAddressId = custAddr.id;
    }
    if (!customerShippingAddressId) {
      customerShippingAddressId = customerBillingAddressId;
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

    const orgTaxes = await db
      .select({ id: taxes.id, rateBps: taxes.rateBps })
      .from(taxes)
      .where(eq(taxes.organizationId, locals.org.id));
    const taxRateMap = new Map(orgTaxes.map((t) => [t.id, t.rateBps]));

    const lines: CreateSalesLineInput[] = parsedLines.map((l) => {
      const pricePaise = Math.round(Number(l.price || 0) * 100);
      const qty = parseInt(String(l.quantity || "1"), 10);
      const discountBps = Math.round(Number(l.discountPercent || 0) * 100);
      const discountAmt = Math.round((pricePaise * qty * discountBps) / 10000);
      const taxId = l.taxId || null;

      return {
        productId: l.itemKind === "PRODUCT" ? l.itemId : null,
        serviceId: l.itemKind === "SERVICE" ? l.itemId : null,
        taxId,
        taxRate: taxId ? (taxRateMap.get(taxId) ?? 0) : 0,
        price: pricePaise,
        quantity: qty,
        discountPercent: discountBps,
        discountAmount: discountAmt,
        description: l.description?.trim() || null,
      };
    });

    try {
      await updateSalesDocument(params.id, locals.org.id, {
        customerId,
        customerBillingAddressId,
        customerShippingAddressId,
        billingAddressId: orgBillingAddressId,
        shippingAddressId: orgShippingAddressId,
        warehouseId,
        type,
        date: new Date(dateStr),
        dueDate: dueDateStr ? new Date(dueDateStr) : null,
        isReverseCharge,
        referenceNum,
        remarks,
        lines,
      });

      if (postImmediately && type === "INVOICE") {
        await postSalesInvoice(params.id, locals.org.id, locals.user?.id);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to update sales document.";
      return fail(400, { error: message });
    }

    throw redirect(303, `/sales/${params.id}`);
  },
};
