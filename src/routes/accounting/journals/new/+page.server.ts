import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts } from "$lib/server/db/schemas/accounting";
import {
  createJournalVoucher,
  getNextVoucherNumber,
  type CreateJournalLineInput,
} from "$lib/server/accounting/journal-service";
import { voucherTypes, type VoucherType } from "$lib/enums/accounting";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const orgAccounts = await db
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
    .orderBy(asc(accounts.code), asc(accounts.name));

  const suggestedNumber = await getNextVoucherNumber(orgId, "JOURNAL");

  return {
    accounts: orgAccounts,
    voucherTypes,
    suggestedNumber,
  };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const type = String(formData.get("type") || "JOURNAL") as VoucherType;
    const number = String(formData.get("number") || "").trim();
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

      lines = parsed.map((item: { accountId: string; entryType: "DEBIT" | "CREDIT"; amount: number; remarks?: string }) => ({
        accountId: item.accountId,
        entryType: item.entryType,
        amount: Math.round(Number(item.amount) * 100), // convert rupees/dollars to lowest unit
        remarks: item.remarks || null,
      }));
    } catch {
      return fail(400, { error: "Invalid line items format." });
    }

    try {
      await createJournalVoucher({
        organizationId: locals.org.id,
        type,
        number: number || undefined,
        date,
        narration,
        referenceDoc,
        lines,
        postImmediately,
      });

      throw redirect(303, "/accounting/journals");
    } catch (err: unknown) {
      if (err && typeof err === "object" && "status" in err && "location" in err) {
        throw err;
      }
      const message = err instanceof Error ? err.message : "Failed to record journal voucher.";
      return fail(400, { error: message });
    }
  },
};
