import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journals, journalEntries } from "$lib/server/db/schemas/accounting";
import {
  updateJournalVoucher,
  type CreateJournalLineInput,
} from "$lib/server/accounting/journal-service";
import { voucherTypes, type VoucherType } from "$lib/enums/accounting";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [journal] = await db
    .select()
    .from(journals)
    .where(and(eq(journals.id, params.id), eq(journals.organizationId, orgId)))
    .limit(1);

  if (!journal) {
    throw error(404, "Journal voucher not found.");
  }

  if (journal.status !== "DRAFT") {
    throw redirect(303, `/accounting/journals/${journal.id}`);
  }

  const [lines, orgAccounts] = await Promise.all([
    db.select().from(journalEntries).where(eq(journalEntries.journalId, journal.id)),
    db
      .select({
        id: accounts.id,
        name: accounts.name,
        code: accounts.code,
        type: accounts.type,
        subType: accounts.subType,
        normalBalance: accounts.normalBalance,
      })
      .from(accounts)
      .where(and(eq(accounts.organizationId, orgId), eq(accounts.isGroup, false)))
      .orderBy(asc(accounts.code), asc(accounts.name)),
  ]);

  return {
    journal,
    lines,
    accounts: orgAccounts,
    voucherTypes,
  };
};

export const actions: Actions = {
  default: async ({ request, params, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const type = String(formData.get("type") || "JOURNAL") as VoucherType;
    const dateStr = String(formData.get("date") || "");
    const narration = String(formData.get("narration") || "").trim();
    const referenceDoc = String(formData.get("referenceDoc") || "").trim() || null;
    const postImmediately = formData.get("postImmediately") === "true";
    const rawLinesJson = String(formData.get("linesJson") || "[]");

    if (!narration || narration.length < 3) {
      return fail(400, { error: "Narration is required (minimum 3 characters)." });
    }

    const date = dateStr ? new Date(dateStr) : new Date();

    let lines: CreateJournalLineInput[] = [];
    try {
      const parsed = JSON.parse(rawLinesJson);
      if (!Array.isArray(parsed) || parsed.length < 2) {
        return fail(400, { error: "At least two line items are required." });
      }

      lines = parsed.map(
        (item: {
          accountId: string;
          entryType: "DEBIT" | "CREDIT";
          amount: number;
          remarks?: string;
        }) => ({
          accountId: item.accountId,
          entryType: item.entryType,
          amount: Math.round(Number(item.amount) * 100),
          remarks: item.remarks || null,
        }),
      );
    } catch {
      return fail(400, { error: "Invalid line items format." });
    }

    try {
      await updateJournalVoucher(params.id, locals.org.id, {
        type,
        date,
        narration,
        referenceDoc,
        lines,
        postImmediately,
      });

      throw redirect(303, `/accounting/journals/${params.id}`);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "status" in err && "location" in err) {
        throw err;
      }
      const message =
        err instanceof Error ? err.message : "Failed to update journal voucher.";
      return fail(400, { error: message });
    }
  },
};
