import { fail, redirect } from "@sveltejs/kit";
import { eq, and, desc, sql } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { journals, journalEntries } from "$lib/server/db/schemas/accounting";
import { postJournalVoucher, voidJournalVoucher } from "$lib/server/accounting/journal-service";
import { voucherTypes, journalStatuses } from "$lib/enums/accounting";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  // Query journals with their total debit amounts
  const orgJournals = await db
    .select({
      id: journals.id,
      number: journals.number,
      type: journals.type,
      status: journals.status,
      date: journals.date,
      narration: journals.narration,
      referenceDoc: journals.referenceDoc,
      postedAt: journals.postedAt,
      reversesJournalId: journals.reversesJournalId,
    })
    .from(journals)
    .where(eq(journals.organizationId, orgId))
    .orderBy(desc(journals.date), desc(journals.number));

  // Compute total amount for each journal (sum of DEBITs)
  const lineTotals = await db
    .select({
      journalId: journalEntries.journalId,
      totalAmount: sql<number>`SUM(CASE WHEN ${journalEntries.entryType} = 'DEBIT' THEN ${journalEntries.amount} ELSE 0 END)`,
      lineCount: sql<number>`COUNT(*)`,
    })
    .from(journalEntries)
    .groupBy(journalEntries.journalId);

  const totalMap = new Map(lineTotals.map((t) => [t.journalId, { amount: t.totalAmount, count: t.lineCount }]));

  const journalsWithTotals = orgJournals.map((j) => {
    const info = totalMap.get(j.id) || { amount: 0, count: 0 };
    return {
      ...j,
      totalAmount: info.amount,
      lineCount: info.count,
    };
  });

  return {
    journals: journalsWithTotals,
    voucherTypes,
    journalStatuses,
  };
};

export const actions: Actions = {
  postJournal: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const journalId = String(formData.get("journalId") || "");

    try {
      await postJournalVoucher(journalId, locals.org.id);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to post voucher.";
      return fail(400, { error: message });
    }
  },

  voidJournal: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const journalId = String(formData.get("journalId") || "");
    const reason = String(formData.get("reason") || "").trim() || "Voided by user";

    try {
      await voidJournalVoucher(journalId, locals.org.id, reason);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to void voucher.";
      return fail(400, { error: message });
    }
  },
};
