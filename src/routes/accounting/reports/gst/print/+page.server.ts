import { redirect } from "@sveltejs/kit";
import { eq, and, desc, gte, lte, inArray } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { salesDocs, salesDocLineItems } from "$lib/server/db/schemas/sales";
import { purchaseDocs, purchaseDocLineItems } from "$lib/server/db/schemas/purchase";
import { customers, vendors } from "$lib/server/db/schemas/parties";
import { products, services } from "$lib/server/db/schemas/inventories";
import { taxes } from "$lib/server/db/schemas/taxes";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";

export const load: PageServerLoad = async ({ url, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .split("T")[0];
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toISOString()
    .split("T")[0];

  const startDateStr = url.searchParams.get("from") || defaultStart;
  const endDateStr = url.searchParams.get("to") || defaultEnd;

  const startDate = new Date(startDateStr);
  const endDate = new Date(endDateStr);
  endDate.setHours(23, 59, 59, 999);

  // 1. Fetch Posted Sales Invoices
  const postedSales = await db
    .select({
      id: salesDocs.id,
      number: salesDocs.number,
      date: salesDocs.date,
      customerName: customers.name,
      customerGstin: customers.gstin,
      isReverseCharge: salesDocs.isReverseCharge,
    })
    .from(salesDocs)
    .innerJoin(customers, eq(salesDocs.customerId, customers.id))
    .where(
      and(
        eq(salesDocs.organizationId, orgId),
        eq(salesDocs.type, "INVOICE"),
        eq(salesDocs.status, "POSTED"),
        gte(salesDocs.date, startDate),
        lte(salesDocs.date, endDate),
      ),
    )
    .orderBy(desc(salesDocs.date));

  const salesDocIds = postedSales.map((s) => s.id);
  const b2bInvoices: any[] = [];
  const b2cInvoices: any[] = [];

  let totalOutwardTaxable = 0;
  let totalOutwardCgst = 0;
  let totalOutwardSgst = 0;
  let totalOutwardIgst = 0;

  const hsnSummary: Record<
    string,
    {
      code: string;
      description: string;
      quantity: number;
      taxableValue: number;
      cgst: number;
      sgst: number;
      igst: number;
      totalTax: number;
    }
  > = {};

  if (salesDocIds.length > 0) {
    const sLines = await db
      .select({
        salesDocId: salesDocLineItems.salesDocId,
        productId: salesDocLineItems.productId,
        productName: products.name,
        productSku: products.sku,
        productHsn: products.hsnCode,
        serviceId: salesDocLineItems.serviceId,
        serviceName: services.name,
        serviceSac: services.sacCode,
        price: salesDocLineItems.price,
        quantity: salesDocLineItems.quantity,
        discountAmount: salesDocLineItems.discountAmount,
        taxRate: salesDocLineItems.taxRate,
      })
      .from(salesDocLineItems)
      .leftJoin(products, eq(salesDocLineItems.productId, products.id))
      .leftJoin(services, eq(salesDocLineItems.serviceId, services.id))
      .where(inArray(salesDocLineItems.salesDocId, salesDocIds));

    const linesByDoc: Record<string, typeof sLines> = {};
    for (const l of sLines) {
      if (!linesByDoc[l.salesDocId]) linesByDoc[l.salesDocId] = [];
      linesByDoc[l.salesDocId].push(l);

      const hsn = l.productHsn || l.serviceSac || l.productSku || "NA";
      const descName = l.productName || l.serviceName || "Item";
      const net = l.price * l.quantity - (l.discountAmount || 0);
      const tax = Math.round((net * (l.taxRate || 0)) / 10000);

      if (!hsnSummary[hsn]) {
        hsnSummary[hsn] = {
          code: hsn,
          description: descName,
          quantity: 0,
          taxableValue: 0,
          cgst: 0,
          sgst: 0,
          igst: 0,
          totalTax: 0,
        };
      }
      const halfTax = Math.round(tax / 2);
      hsnSummary[hsn].quantity += l.quantity;
      hsnSummary[hsn].taxableValue += net;
      hsnSummary[hsn].cgst += halfTax;
      hsnSummary[hsn].sgst += tax - halfTax;
      hsnSummary[hsn].totalTax += tax;
    }

    for (const doc of postedSales) {
      const docLines = linesByDoc[doc.id] || [];
      let docTaxable = 0;
      let docTax = 0;

      for (const l of docLines) {
        const net = l.price * l.quantity - (l.discountAmount || 0);
        const tax = Math.round((net * (l.taxRate || 0)) / 10000);
        docTaxable += net;
        docTax += tax;
      }

      const halfTax = Math.round(docTax / 2);
      const cgst = halfTax;
      const sgst = docTax - halfTax;

      totalOutwardTaxable += docTaxable;
      totalOutwardCgst += cgst;
      totalOutwardSgst += sgst;

      const row = {
        ...doc,
        taxableValue: docTaxable,
        cgst,
        sgst,
        igst: 0,
        totalTax: docTax,
        grandTotal: docTaxable + docTax,
      };

      if (doc.customerGstin) {
        b2bInvoices.push(row);
      } else {
        b2cInvoices.push(row);
      }
    }
  }

  // 2. Fetch Posted Purchase Invoices (Eligible ITC)
  const postedPurchases = await db
    .select({
      id: purchaseDocs.id,
      number: purchaseDocs.number,
      date: purchaseDocs.date,
      vendorName: vendors.name,
      vendorGstin: vendors.gstin,
      isReverseCharge: purchaseDocs.isReverseCharge,
      isItcEligible: purchaseDocs.isItcEligible,
    })
    .from(purchaseDocs)
    .innerJoin(vendors, eq(purchaseDocs.vendorId, vendors.id))
    .where(
      and(
        eq(purchaseDocs.organizationId, orgId),
        eq(purchaseDocs.type, "INVOICE"),
        eq(purchaseDocs.status, "POSTED"),
        eq(purchaseDocs.isItcEligible, true),
        gte(purchaseDocs.date, startDate),
        lte(purchaseDocs.date, endDate),
      ),
    )
    .orderBy(desc(purchaseDocs.date));

  const purchaseDocIds = postedPurchases.map((p) => p.id);
  let totalInwardTaxable = 0;
  let totalItcCgst = 0;
  let totalItcSgst = 0;
  let totalItcIgst = 0;

  if (purchaseDocIds.length > 0) {
    const pLines = await db
      .select({
        purchaseDocId: purchaseDocLineItems.purchaseDocId,
        price: purchaseDocLineItems.price,
        quantity: purchaseDocLineItems.quantity,
        discountAmount: purchaseDocLineItems.discountAmount,
        taxRateBps: taxes.rateBps,
      })
      .from(purchaseDocLineItems)
      .leftJoin(taxes, eq(purchaseDocLineItems.taxId, taxes.id))
      .where(inArray(purchaseDocLineItems.purchaseDocId, purchaseDocIds));

    const linesByPurch: Record<string, typeof pLines> = {};
    for (const l of pLines) {
      if (!linesByPurch[l.purchaseDocId]) linesByPurch[l.purchaseDocId] = [];
      linesByPurch[l.purchaseDocId].push(l);
    }

    for (const doc of postedPurchases) {
      const docLines = linesByPurch[doc.id] || [];
      let docTaxable = 0;
      let docTax = 0;

      for (const l of docLines) {
        const net = l.price * l.quantity - (l.discountAmount || 0);
        const tax = Math.round((net * (l.taxRateBps || 0)) / 10000);
        docTaxable += net;
        docTax += tax;
      }

      const halfTax = Math.round(docTax / 2);
      const cgst = halfTax;
      const sgst = docTax - halfTax;

      totalInwardTaxable += docTaxable;
      totalItcCgst += cgst;
      totalItcSgst += sgst;
    }
  }

  // 3. Compute Net GST Payable
  const netCgstPayable = Math.max(0, totalOutwardCgst - totalItcCgst);
  const netSgstPayable = Math.max(0, totalOutwardSgst - totalItcSgst);
  const netIgstPayable = Math.max(0, totalOutwardIgst - totalItcIgst);
  const netTotalPayable = netCgstPayable + netSgstPayable + netIgstPayable;

  const excessItc =
    Math.max(0, totalItcCgst - totalOutwardCgst) +
    Math.max(0, totalItcSgst - totalOutwardSgst) +
    Math.max(0, totalItcIgst - totalOutwardIgst);

  const orgAddrs = await db
    .select()
    .from(organizationAddresses)
    .where(eq(organizationAddresses.organizationId, orgId));

  const defaultAddr = orgAddrs.find((a) => a.isDefault) ?? orgAddrs[0];

  return {
    period: {
      from: startDateStr,
      to: endDateStr,
    },
    gstr1: {
      b2b: b2bInvoices,
      b2c: b2cInvoices,
      hsnSummary: Object.values(hsnSummary),
      totalTaxable: totalOutwardTaxable,
      totalCgst: totalOutwardCgst,
      totalSgst: totalOutwardSgst,
      totalIgst: totalOutwardIgst,
      totalTax: totalOutwardCgst + totalOutwardSgst + totalOutwardIgst,
    },
    gstr3b: {
      outward: {
        taxable: totalOutwardTaxable,
        cgst: totalOutwardCgst,
        sgst: totalOutwardSgst,
        igst: totalOutwardIgst,
        totalTax: totalOutwardCgst + totalOutwardSgst + totalOutwardIgst,
      },
      itc: {
        taxable: totalInwardTaxable,
        cgst: totalItcCgst,
        sgst: totalItcSgst,
        igst: totalItcIgst,
        totalItc: totalItcCgst + totalItcSgst + totalItcIgst,
      },
      netPayable: {
        cgst: netCgstPayable,
        sgst: netSgstPayable,
        igst: netIgstPayable,
        total: netTotalPayable,
        excessItc,
      },
    },
    org: {
      name: locals.org.name,
      type: locals.org.type,
      gstin: locals.org.gstin,
      registrationId: locals.org.registrationId,
      address: defaultAddr
        ? `${defaultAddr.address}, ${defaultAddr.city}, ${defaultAddr.state} - ${defaultAddr.postalCode}`
        : null,
      contactNumber: defaultAddr?.contactNumber ?? null,
      emailAddress: defaultAddr?.emailAddress ?? null,
    },
  };
};
