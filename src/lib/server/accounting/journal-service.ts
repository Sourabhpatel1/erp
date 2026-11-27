import { eq, and, sql, desc, asc, lte, gte } from "drizzle-orm";
import { db } from "../db";
import {
  journals,
  journalEntries,
  accounts,
  type Journal,
  type JournalEntry,
  type Account,
} from "../db/schemas/accounting";
import type { VoucherType, EntryDirection } from "$lib/enums/accounting";

export interface CreateJournalLineInput {
  accountId: string;
  entryType: EntryDirection;
  amount: number; // in lowest currency units (e.g. paise / cents)
  remarks?: string | null;
}

export interface CreateJournalInput {
  organizationId: string;
  type: VoucherType;
  number?: string;
  date: Date;
  narration: string;
  referenceDoc?: string | null;
  referenceDocId?: string | null;
  lines: CreateJournalLineInput[];
  postImmediately?: boolean;
}

const voucherPrefixMap: Record<string, string> = {
  JOURNAL: "JV",
  PAYMENT: "PMT",
  RECEIPT: "RCP",
  CONTRA: "CTR",
  SALES: "SJ",
  PURCHASE: "PJ",
  SALES_RETURN: "SRJ",
  PURCHASE_RETURN: "PRJ",
  ASSET_PURCHASE: "APJ",
  ASSET_DISPOSAL: "ADJ",
  CAPITAL: "CAP",
  DRAWINGS: "DRW",
  LOAN: "LN",
};

/**
 * Generate a sequential voucher number (e.g. "JV-2026-0001")
 */
export async function getNextVoucherNumber(
  organizationId: string,
  type: VoucherType,
): Promise<string> {
  const prefix = voucherPrefixMap[type] ?? "VCH";
  const year = new Date().getFullYear();
  const searchPattern = `${prefix}-${year}-%`;

  const lastVouchers = await db
    .select({ number: journals.number })
    .from(journals)
    .where(
      and(
        eq(journals.organizationId, organizationId),
        sql`${journals.number} LIKE ${searchPattern}`,
      ),
    )
    .orderBy(desc(journals.number))
    .limit(1);

  let nextSeq = 1;
  if (lastVouchers.length > 0) {
    const parts = lastVouchers[0].number.split("-");
    const num = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(num)) {
      nextSeq = num + 1;
    }
  }

  return `${prefix}-${year}-${String(nextSeq).padStart(4, "0")}`;
}

/**
 * Create a new journal voucher and its corresponding debit/credit lines.
 */
export async function createJournalVoucher(
  input: CreateJournalInput,
): Promise<{ journal: Journal; lines: JournalEntry[] }> {
  if (input.lines.length < 2) {
    throw new Error("A journal voucher must have at least two entry lines.");
  }

  let totalDebit = 0;
  let totalCredit = 0;

  for (const line of input.lines) {
    if (line.amount <= 0) {
      throw new Error("Line amount must be strictly greater than zero.");
    }
    if (line.entryType === "DEBIT") {
      totalDebit += line.amount;
    } else {
      totalCredit += line.amount;
    }
  }

  if (input.postImmediately && totalDebit !== totalCredit) {
    throw new Error(
      `Cannot post an unbalanced voucher. Total Debits (${totalDebit}) must equal Total Credits (${totalCredit}).`,
    );
  }

  const number = input.number || (await getNextVoucherNumber(input.organizationId, input.type));
  const status = input.postImmediately ? "POSTED" : "DRAFT";
  const postedAt = input.postImmediately ? new Date() : null;

  // Insert journal master and entries
  const [createdJournal] = await db
    .insert(journals)
    .values({
      organizationId: input.organizationId,
      type: input.type,
      number,
      status,
      date: input.date,
      narration: input.narration,
      referenceDoc: input.referenceDoc ?? null,
      referenceDocId: input.referenceDocId ?? null,
      postedAt,
    })
    .returning();

  const linesToInsert = input.lines.map((l) => ({
    journalId: createdJournal.id,
    accountId: l.accountId,
    entryType: l.entryType,
    amount: l.amount,
    remarks: l.remarks ?? null,
  }));

  const insertedLines = await db
    .insert(journalEntries)
    .values(linesToInsert)
    .returning();

  return { journal: createdJournal, lines: insertedLines };
}

/**
 * Update an existing DRAFT journal voucher and replace its debit/credit lines.
 */
export async function updateJournalVoucher(
  journalId: string,
  organizationId: string,
  input: Omit<CreateJournalInput, "organizationId" | "number" | "referenceDocId">,
): Promise<{ journal: Journal; lines: JournalEntry[] }> {
  const [existing] = await db
    .select()
    .from(journals)
    .where(and(eq(journals.id, journalId), eq(journals.organizationId, organizationId)))
    .limit(1);

  if (!existing) throw new Error("Journal voucher not found.");
  if (existing.status !== "DRAFT") {
    throw new Error("Only DRAFT journal vouchers can be edited.");
  }
  if (input.lines.length < 2) {
    throw new Error("A journal voucher must have at least two entry lines.");
  }

  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of input.lines) {
    if (line.amount <= 0) {
      throw new Error("Line amount must be strictly greater than zero.");
    }
    if (line.entryType === "DEBIT") totalDebit += line.amount;
    else totalCredit += line.amount;
  }

  if (input.postImmediately && totalDebit !== totalCredit) {
    throw new Error(
      `Cannot post an unbalanced voucher. Total Debits (${totalDebit}) must equal Total Credits (${totalCredit}).`,
    );
  }

  const status = input.postImmediately ? "POSTED" : "DRAFT";
  const postedAt = input.postImmediately ? new Date() : null;

  const [updatedJournal] = await db
    .update(journals)
    .set({
      type: input.type,
      date: input.date,
      narration: input.narration,
      referenceDoc: input.referenceDoc ?? null,
      status,
      postedAt,
    })
    .where(eq(journals.id, journalId))
    .returning();

  await db.delete(journalEntries).where(eq(journalEntries.journalId, journalId));

  const insertedLines = await db
    .insert(journalEntries)
    .values(
      input.lines.map((l) => ({
        journalId,
        accountId: l.accountId,
        entryType: l.entryType,
        amount: l.amount,
        remarks: l.remarks ?? null,
      })),
    )
    .returning();

  return { journal: updatedJournal, lines: insertedLines };
}

/**
 * Post an existing DRAFT journal voucher.
 */
export async function postJournalVoucher(
  journalId: string,
  organizationId: string,
): Promise<Journal> {
  const [journal] = await db
    .select()
    .from(journals)
    .where(and(eq(journals.id, journalId), eq(journals.organizationId, organizationId)))
    .limit(1);

  if (!journal) {
    throw new Error("Journal voucher not found.");
  }

  if (journal.status === "POSTED") {
    return journal;
  }

  if (journal.status === "VOID") {
    throw new Error("Cannot post a voided journal voucher.");
  }

  const lines = await db
    .select()
    .from(journalEntries)
    .where(eq(journalEntries.journalId, journalId));

  if (lines.length < 2) {
    throw new Error("Cannot post a voucher with fewer than two line items.");
  }

  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of lines) {
    if (line.entryType === "DEBIT") totalDebit += line.amount;
    else totalCredit += line.amount;
  }

  if (totalDebit !== totalCredit) {
    throw new Error(
      `Cannot post unbalanced voucher: Total Debits (${totalDebit}) must equal Total Credits (${totalCredit}).`,
    );
  }

  const [posted] = await db
    .update(journals)
    .set({
      status: "POSTED",
      postedAt: new Date(),
    })
    .where(eq(journals.id, journalId))
    .returning();

  return posted;
}

/**
 * Void an existing POSTED journal voucher by creating an automated reversal voucher.
 */
export async function voidJournalVoucher(
  journalId: string,
  organizationId: string,
  voidReason?: string,
): Promise<{ original: Journal; reversal: Journal }> {
  const [original] = await db
    .select()
    .from(journals)
    .where(and(eq(journals.id, journalId), eq(journals.organizationId, organizationId)))
    .limit(1);

  if (!original) throw new Error("Journal voucher not found.");
  if (original.status === "VOID") throw new Error("Journal is already voided.");

  const originalLines = await db
    .select()
    .from(journalEntries)
    .where(eq(journalEntries.journalId, journalId));

  // Mark original as VOID
  const [voidedOriginal] = await db
    .update(journals)
    .set({ status: "VOID" })
    .where(eq(journals.id, journalId))
    .returning();

  // If the original was never posted, no reversal voucher is required
  if (original.status === "DRAFT") {
    return { original: voidedOriginal, reversal: voidedOriginal };
  }

  // Create reversal voucher with reversed debits and credits
  const reversalLines: CreateJournalLineInput[] = originalLines.map((l) => ({
    accountId: l.accountId,
    entryType: l.entryType === "DEBIT" ? "CREDIT" : "DEBIT",
    amount: l.amount,
    remarks: `Reversal of ${original.number}: ${l.remarks || ""}`.trim(),
  }));

  const reversalNumber = await getNextVoucherNumber(organizationId, original.type);
  const reversalNarration = `[REVERSAL OF ${original.number}] ${voidReason || original.narration}`;

  const [reversalJournal] = await db
    .insert(journals)
    .values({
      organizationId,
      reversesJournalId: original.id,
      type: original.type,
      number: reversalNumber,
      status: "POSTED",
      date: new Date(),
      narration: reversalNarration,
      postedAt: new Date(),
    })
    .returning();

  await db.insert(journalEntries).values(
    reversalLines.map((l) => ({
      journalId: reversalJournal.id,
      accountId: l.accountId,
      entryType: l.entryType,
      amount: l.amount,
      remarks: l.remarks ?? null,
    })),
  );

  return { original: voidedOriginal, reversal: reversalJournal };
}

/**
 * Calculate balances for all accounts within an organization up to an optional date.
 */
export async function getAccountBalances(
  organizationId: string,
  asOfDate?: Date,
): Promise<Map<string, { totalDebit: number; totalCredit: number; netBalance: number }>> {
  // Query all posted entries up to the target date
  let conditions = and(
    eq(journals.organizationId, organizationId),
    eq(journals.status, "POSTED"),
  );

  if (asOfDate) {
    conditions = and(conditions, lte(journals.date, asOfDate));
  }

  const postedRows = await db
    .select({
      accountId: journalEntries.accountId,
      entryType: journalEntries.entryType,
      amount: journalEntries.amount,
      normalBalance: accounts.normalBalance,
    })
    .from(journalEntries)
    .innerJoin(journals, eq(journalEntries.journalId, journals.id))
    .innerJoin(accounts, eq(journalEntries.accountId, accounts.id))
    .where(conditions);

  const balanceMap = new Map<
    string,
    { totalDebit: number; totalCredit: number; netBalance: number }
  >();

  for (const row of postedRows) {
    const existing = balanceMap.get(row.accountId) || {
      totalDebit: 0,
      totalCredit: 0,
      netBalance: 0,
    };

    if (row.entryType === "DEBIT") {
      existing.totalDebit += row.amount;
    } else {
      existing.totalCredit += row.amount;
    }

    if (row.normalBalance === "DEBIT") {
      existing.netBalance = existing.totalDebit - existing.totalCredit;
    } else {
      existing.netBalance = existing.totalCredit - existing.totalDebit;
    }

    balanceMap.set(row.accountId, existing);
  }

  return balanceMap;
}
