import { redirect } from "@sveltejs/kit";
import { eq, desc, and, sql } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  salesDocs,
  salesDocLineItems,
} from "$lib/server/db/schemas/sales";
import { customers } from "$lib/server/db/schemas/parties";
import { warehouses } from "$lib/server/db/schemas/inventories";
import { journals } from "$lib/server/db/schemas/accounting";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const docs = await db
    .select({
      id: salesDocs.id,
      number: salesDocs.number,
      type: salesDocs.type,
      status: salesDocs.status,
      date: salesDocs.date,
      dueDate: salesDocs.dueDate,
      customerId: salesDocs.customerId,
      customerName: customers.name,
      customerGstin: customers.gstin,
      warehouseName: warehouses.name,
      journalId: salesDocs.journalId,
      journalNumber: journals.number,
      createdAt: salesDocs.createdAt,
    })
    .from(salesDocs)
    .innerJoin(customers, eq(salesDocs.customerId, customers.id))
    .leftJoin(warehouses, eq(salesDocs.warehouseId, warehouses.id))
    .leftJoin(journals, eq(salesDocs.journalId, journals.id))
    .where(eq(salesDocs.organizationId, orgId))
    .orderBy(desc(salesDocs.date), desc(salesDocs.createdAt));

  // Compute total amounts per document from line items
  const docIds = docs.map((d) => d.id);
  const docTotals: Record<string, number> = {};

  if (docIds.length > 0) {
    const lines = await db
      .select({
        salesDocId: salesDocLineItems.salesDocId,
        price: salesDocLineItems.price,
        quantity: salesDocLineItems.quantity,
        discountAmount: salesDocLineItems.discountAmount,
        taxRate: salesDocLineItems.taxRate,
      })
      .from(salesDocLineItems)
      .where(sql`${salesDocLineItems.salesDocId} IN ${docIds}`);

    for (const l of lines) {
      const net = l.price * l.quantity - (l.discountAmount || 0);
      const tax = Math.round((net * (l.taxRate || 0)) / 10000);
      const total = net + tax;
      docTotals[l.salesDocId] = (docTotals[l.salesDocId] || 0) + total;
    }
  }

  const docsWithTotals = docs.map((d) => ({
    ...d,
    totalAmount: docTotals[d.id] || 0,
  }));

  return {
    documents: docsWithTotals,
  };
};
