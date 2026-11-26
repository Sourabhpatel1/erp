import { redirect } from "@sveltejs/kit";
import { eq, and, asc, lte } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journals, journalEntries } from "$lib/server/db/schemas/accounting";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";

export const load: PageServerLoad = async ({ url, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;
  const asOfParam = url.searchParams.get("asOf");
  const asOfDate = asOfParam ? new Date(asOfParam) : new Date();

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

  const accountsWithBalances = orgAccounts.map((acc) => {
    const totals = accountTotals.get(acc.id) || { debits: 0, credits: 0 };
    const net = totals.debits - totals.credits;

    let debit = 0;
    let credit = 0;
    if (net > 0) {
      debit = net;
    } else if (net < 0) {
      credit = Math.abs(net);
    }

    grandTotalDebit += debit;
    grandTotalCredit += credit;

    return {
      id: acc.id,
      code: acc.code,
      name: acc.name,
      type: acc.type,
      subType: acc.subType,
      debit,
      credit,
    };
  });

  const orgAddrs = await db
    .select()
    .from(organizationAddresses)
    .where(eq(organizationAddresses.organizationId, orgId));

  const defaultAddr = orgAddrs.find((a) => a.isDefault) ?? orgAddrs[0];

  return {
    accounts: accountsWithBalances,
    grandTotalDebit,
    grandTotalCredit,
    isBalanced: grandTotalDebit === grandTotalCredit,
    asOfDate: asOfDate.toISOString().split("T")[0],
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
