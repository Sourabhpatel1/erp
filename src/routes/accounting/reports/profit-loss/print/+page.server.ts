import { redirect } from "@sveltejs/kit";
import { eq, and, asc, gte, lte } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journals, journalEntries } from "$lib/server/db/schemas/accounting";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";

export const load: PageServerLoad = async ({ url, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;
  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), 0, 1);
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");

  const fromDate = fromParam ? new Date(fromParam) : defaultFrom;
  const toDate = toParam ? new Date(toParam) : now;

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
    accountNetMap.set(entry.accountId, prev + (entry.entryType === "DEBIT" ? entry.amount : -entry.amount));
  }

  const revenueRows: { code: string | null; name: string; amount: number }[] = [];
  const cogsRows: { code: string | null; name: string; amount: number }[] = [];
  const opexRows: { code: string | null; name: string; amount: number }[] = [];

  let totalRevenues = 0;
  let totalCogs = 0;
  let totalOpex = 0;

  for (const acc of incomeAccounts) {
    const netRaw = accountNetMap.get(acc.id) || 0;

    if (acc.type === "REVENUES") {
      const rev = -netRaw;
      if (rev !== 0) {
        revenueRows.push({ code: acc.code, name: acc.name, amount: rev });
        totalRevenues += rev;
      }
    } else if (acc.type === "EXPENSES") {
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

  const orgAddrs = await db
    .select()
    .from(organizationAddresses)
    .where(eq(organizationAddresses.organizationId, orgId));

  const defaultAddr = orgAddrs.find((a) => a.isDefault) ?? orgAddrs[0];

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
