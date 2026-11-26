import { redirect } from "@sveltejs/kit";
import { eq, and, asc, gte, lte } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journals, journalEntries } from "$lib/server/db/schemas/accounting";

export const load: PageServerLoad = async ({ url, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;
  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), 0, 1); // Jan 1 of current year
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");

  const fromDate = fromParam ? new Date(fromParam) : defaultFrom;
  const toDate = toParam ? new Date(toParam) : now;

  // Query all accounts with type REVENUES or EXPENSES
  const incomeAccounts = await db
    .select({
      id: accounts.id,
      code: accounts.code,
      name: accounts.name,
      type: accounts.type,
      subType: accounts.subType,
      normalBalance: accounts.normalBalance,
    })
    .from(accounts)
    .where(
      and(
        eq(accounts.organizationId, orgId),
        eq(accounts.isGroup, false),
      ),
    )
    .orderBy(asc(accounts.code), asc(accounts.name));

  // Query posted entries within period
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
        gte(journals.date, fromDate),
        lte(journals.date, toDate),
      ),
    );

  const accountNetMap = new Map<string, number>();
  for (const entry of postedEntries) {
    const prev = accountNetMap.get(entry.accountId) || 0;
    // For debit: +amount, for credit: -amount
    accountNetMap.set(entry.accountId, prev + (entry.entryType === "DEBIT" ? entry.amount : -entry.amount));
  }

  // Segregate into Revenues, COGS, and Operating Expenses
  const revenueRows: { code: string | null; name: string; amount: number }[] = [];
  const cogsRows: { code: string | null; name: string; amount: number }[] = [];
  const opexRows: { code: string | null; name: string; amount: number }[] = [];

  let totalRevenues = 0;
  let totalCogs = 0;
  let totalOpex = 0;

  for (const acc of incomeAccounts) {
    const netRaw = accountNetMap.get(acc.id) || 0;

    if (acc.type === "REVENUES") {
      // Normal balance is CREDIT, so revenue is -netRaw (credits - debits)
      const rev = -netRaw;
      if (rev !== 0) {
        revenueRows.push({ code: acc.code, name: acc.name, amount: rev });
        totalRevenues += rev;
      }
    } else if (acc.type === "EXPENSES") {
      // Normal balance is DEBIT, so expense is netRaw (debits - credits)
      const exp = netRaw;
      if (exp !== 0) {
        if (acc.subType === "COST_OF_GOODS_SOLD" || acc.subType === "DIRECT_EXPENSES") {
          cogsRows.push({ code: acc.code, name: acc.name, amount: exp });
          totalCogs += exp;
        } else {
          opexRows.push({ code: acc.code, name: acc.name, amount: exp });
          totalOpex += exp;
        }
      }
    }
  }

  const grossProfit = totalRevenues - totalCogs;
  const netProfit = grossProfit - totalOpex;

  return {
    fromDate: fromDate.toISOString().split("T")[0],
    toDate: toDate.toISOString().split("T")[0],
    revenueRows,
    cogsRows,
    opexRows,
    totalRevenues,
    totalCogs,
    grossProfit,
    totalOpex,
    netProfit,
  };
};
