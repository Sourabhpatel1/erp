import { fail, redirect } from "@sveltejs/kit";
import { eq, and, desc, sql } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { purchaseDocs, purchaseDocLineItems } from "$lib/server/db/schemas/purchase";
import { vendors } from "$lib/server/db/schemas/parties";
import { warehouses } from "$lib/server/db/schemas/inventories";
import { journals } from "$lib/server/db/schemas/accounting";
import { postPurchaseInvoice } from "$lib/server/purchase/purchase-service";
import {
  purchaseAndSaleDocTypes,
  docWorkflowStatuses,
} from "$lib/enums/documents";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const orgDocs = await db
    .select({
      id: purchaseDocs.id,
      number: purchaseDocs.number,
      type: purchaseDocs.type,
      status: purchaseDocs.status,
      date: purchaseDocs.date,
      vendorId: purchaseDocs.vendorId,
      vendorName: vendors.name,
      warehouseName: warehouses.name,
      postedAt: purchaseDocs.postedAt,
      journalId: purchaseDocs.journalId,
      journalNumber: journals.number,
    })
    .from(purchaseDocs)
    .innerJoin(vendors, eq(purchaseDocs.vendorId, vendors.id))
    .leftJoin(warehouses, eq(purchaseDocs.warehouseId, warehouses.id))
    .leftJoin(journals, eq(purchaseDocs.journalId, journals.id))
    .where(eq(purchaseDocs.organizationId, orgId))
    .orderBy(desc(purchaseDocs.date), desc(purchaseDocs.number));

  // Compute total line values per purchase doc
  const docTotals = await db
    .select({
      docId: purchaseDocLineItems.purchaseDocId,
      subtotal: sql<number>`SUM((${purchaseDocLineItems.price} * ${purchaseDocLineItems.quantity}) - ${purchaseDocLineItems.discountAmount})`,
      lineCount: sql<number>`COUNT(*)`,
    })
    .from(purchaseDocLineItems)
    .groupBy(purchaseDocLineItems.purchaseDocId);

  const totalMap = new Map(docTotals.map((t) => [t.docId, t.subtotal]));

  const populatedDocs = orgDocs.map((d) => ({
    ...d,
    totalAmount: totalMap.get(d.id) || 0,
  }));

  return {
    docs: populatedDocs,
    docTypes: purchaseAndSaleDocTypes,
    statuses: docWorkflowStatuses,
  };
};

export const actions: Actions = {
  postInvoice: async ({ request, locals }) => {
    if (!locals.org || !locals.user) return fail(400, { error: "Unauthorized" });
    const formData = await request.formData();
    const docId = String(formData.get("docId") || "");

    try {
      await postPurchaseInvoice(docId, locals.org.id, locals.user.fullName);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to post purchase invoice.";
      return fail(400, { error: message });
    }
  },
};
