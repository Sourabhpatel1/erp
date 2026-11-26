import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { journals, journalEntries, accounts } from "$lib/server/db/schemas/accounting";
import { postJournalVoucher, voidJournalVoucher } from "$lib/server/accounting/journal-service";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const [journal] = await db
    .select()
    .from(journals)
    .where(and(eq(journals.id, params.id), eq(journals.organizationId, locals.org.id)))
    .limit(1);

  if (!journal) {
    throw error(404, "Journal voucher not found.");
  }

  // Query line items with account details
  const lines = await db
    .select({
      id: journalEntries.id,
      accountId: journalEntries.accountId,
      accountName: accounts.name,
      accountCode: accounts.code,
      accountType: accounts.type,
      entryType: journalEntries.entryType,
      amount: journalEntries.amount,
      remarks: journalEntries.remarks,
    })
    .from(journalEntries)
    .innerJoin(accounts, eq(journalEntries.accountId, accounts.id))
    .where(eq(journalEntries.journalId, journal.id));

  // If this journal was reversed by another, look up the reversal journal
  let reversedBy: { id: string; number: string } | null = null;
  const reversalRows = await db
    .select({ id: journals.id, number: journals.number })
    .from(journals)
    .where(eq(journals.reversesJournalId, journal.id))
    .limit(1);

  if (reversalRows.length > 0) {
    reversedBy = reversalRows[0];
  }

  return {
    journal,
    lines,
    reversedBy,
  };
};

export const actions: Actions = {
  post: async ({ params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    try {
      await postJournalVoucher(params.id, locals.org.id);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to post voucher.";
      return fail(400, { error: message });
    }
  },

  void: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const reason = String(formData.get("reason") || "").trim() || "Voided by user";

    try {
      const { reversal } = await voidJournalVoucher(params.id, locals.org.id, reason);
      throw redirect(303, `/accounting/journals/${reversal.id}`);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "status" in err && "location" in err) {
        throw err;
      }
      const message = err instanceof Error ? err.message : "Failed to void voucher.";
      return fail(400, { error: message });
    }
  },
};
