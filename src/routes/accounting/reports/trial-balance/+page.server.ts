import { redirect } from "@sveltejs/kit";
import { eq, and, asc, lte } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journals, journalEntries } from "$lib/server/db/schemas/accounting";

export const load: PageServerLoad = async ({ url, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;
  const asOfParam = url.searchParams.get("asOf");
  const asOfDate = asOfParam ? new Date(asOfParam) : new Date();

  // Query all active non-group accounts
  const orgAccounts = await db
    .select({
      id: accounts.id,
      code: accounts.code,
      name: accounts.name,
      type: accounts.type,
      subType: accounts.subType,
      normalBalance: accounts.normalBalance,
    })
    .from(accounts)
    .where(and(eq(accounts.organizationId, orgId), eq(accounts.isGroup, false)))
    .orderBy(asc(accounts.code), asc(accounts.name));

  // Query all posted entries up to asOfDate
  const postedEntries = await db
    .select({
      accountId: journalEntries.accountId,
      entryType: journalEntries.entryType,
      amount: journalEntries.amount,
    })
    .from(journalEntries)
    .innerJoin(journals, eq(journalEntries.journalId, journals.id))
    .where(
      and(
        eq(journals.organizationId, orgId),
        eq(journals.status, "POSTED"),
        lte(journals.date, asOfDate),
      ),
    );

  // Accumulate debit and credit totals per account
  const accountTotals = new Map<string, { debits: number; credits: number }>();
  for (const entry of postedEntries) {
    const existing = accountTotals.get(entry.accountId) || { debits: 0, credits: 0 };
    if (entry.entryType === "DEBIT") {
      existing.debits += entry.amount;
    } else {
      existing.credits += entry.amount;
    }
    accountTotals.set(entry.accountId, existing);
  }

  let grandTotalDebit = 0;
  let grandTotalCredit = 0;

  const trialBalanceRows = orgAccounts.map((acc) => {
    const totals = accountTotals.get(acc.id) || { debits: 0, credits: 0 };
    let debitBalance = 0;
    let creditBalance = 0;

    const net = totals.debits - totals.credits;
    if (net > 0) {
      debitBalance = net;
    } else if (net < 0) {
      creditBalance = Math.abs(net);
    }

    grandTotalDebit += debitBalance;
    grandTotalCredit += creditBalance;

    return {
      ...acc,
      totalDebits: totals.debits,
      totalCredits: totals.credits,
      debitBalance,
      creditBalance,
    };
  });

  return {
    asOfDate: asOfDate.toISOString().split("T")[0],
    rows: trialBalanceRows.filter((r) => r.totalDebits > 0 || r.totalCredits > 0),
    grandTotalDebit,
    grandTotalCredit,
    isBalanced: grandTotalDebit === grandTotalCredit,
  };
};
