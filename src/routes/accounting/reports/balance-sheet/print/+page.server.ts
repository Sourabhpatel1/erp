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

  const accountNetMap = new Map<string, number>();
  for (const entry of postedEntries) {
    const prev = accountNetMap.get(entry.accountId) || 0;
    accountNetMap.set(entry.accountId, prev + (entry.entryType === "DEBIT" ? entry.amount : -entry.amount));
  }

  const assetRows: { code: string | null; name: string; subType: string; amount: number }[] = [];
  const liabilityRows: { code: string | null; name: string; subType: string; amount: number }[] = [];
  const equityRows: { code: string | null; name: string; subType: string; amount: number }[] = [];

  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalEquityAccounts = 0;
  let totalRevenues = 0;
  let totalExpenses = 0;

  for (const acc of orgAccounts) {
    const netRaw = accountNetMap.get(acc.id) || 0;

    if (acc.type === "ASSETS") {
      const val = acc.normalBalance === "DEBIT" ? netRaw : -netRaw;
      if (val !== 0) {
        assetRows.push({ code: acc.code, name: acc.name, subType: acc.subType, amount: val });
        totalAssets += val;
      }
    } else if (acc.type === "LIABILITIES") {
      const val = -netRaw;
      if (val !== 0) {
        liabilityRows.push({ code: acc.code, name: acc.name, subType: acc.subType, amount: val });
        totalLiabilities += val;
      }
    } else if (acc.type === "EQUITY") {
      const val = -netRaw;
      if (val !== 0) {
        equityRows.push({ code: acc.code, name: acc.name, subType: acc.subType, amount: val });
        totalEquityAccounts += val;
      }
    } else if (acc.type === "REVENUES") {
      totalRevenues += -netRaw;
    } else if (acc.type === "EXPENSES") {
      totalExpenses += netRaw;
    }
  }

  const retainedEarningsCurrentPeriod = totalRevenues - totalExpenses;
  const totalEquity = totalEquityAccounts + retainedEarningsCurrentPeriod;
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;

  const orgAddrs = await db
    .select()
    .from(organizationAddresses)
    .where(eq(organizationAddresses.organizationId, orgId));

  const defaultAddr = orgAddrs.find((a) => a.isDefault) ?? orgAddrs[0];

  return {
    asOfDate: asOfDate.toISOString().split("T")[0],
    assetRows,
    liabilityRows,
    equityRows,
    totalAssets,
    totalLiabilities,
    totalEquityAccounts,
    retainedEarningsCurrentPeriod,
    totalEquity,
    totalLiabilitiesAndEquity,
    isBalanced: totalAssets === totalLiabilitiesAndEquity,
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
