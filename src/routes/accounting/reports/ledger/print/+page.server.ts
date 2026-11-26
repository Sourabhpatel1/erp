import { redirect } from "@sveltejs/kit";
import { eq, and, asc, lt, gte, lte } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journals, journalEntries } from "$lib/server/db/schemas/accounting";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";

export const load: PageServerLoad = async ({ url, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const orgAccounts = await db
    .select({
      id: accounts.id,
      code: accounts.code,
      name: accounts.name,
      type: accounts.type,
      normalBalance: accounts.normalBalance,
    })
    .from(accounts)
    .where(and(eq(accounts.organizationId, orgId), eq(accounts.isGroup, false)))
    .orderBy(asc(accounts.code), asc(accounts.name));

  const selectedAccountId = url.searchParams.get("accountId") || orgAccounts[0]?.id || "";
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");

  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), now.getMonth(), 1);
  const fromDate = fromParam ? new Date(fromParam) : defaultFrom;
  const toDate = toParam ? new Date(toParam) : now;

  let selectedAccount: (typeof orgAccounts)[number] | null = null;
  let openingBalance = 0;
  let ledgerEntries: {
    date: Date;
    voucherNumber: string;
    voucherType: string;
    journalId: string;
    narration: string;
    remarks: string | null;
    debit: number;
    credit: number;
    runningBalance: number;
  }[] = [];

  if (selectedAccountId) {
    const matched = orgAccounts.find((a) => a.id === selectedAccountId);
    if (matched) {
      selectedAccount = matched;

      const openingRows = await db
        .select({
          entryType: journalEntries.entryType,
          amount: journalEntries.amount,
        })
        .from(journalEntries)
        .innerJoin(journals, eq(journalEntries.journalId, journals.id))
        .where(
          and(
            eq(journals.organizationId, orgId),
            eq(journals.status, "POSTED"),
            eq(journalEntries.accountId, selectedAccountId),
            lt(journals.date, fromDate),
          ),
        );

      let openingDebit = 0;
      let openingCredit = 0;
      for (const r of openingRows) {
        if (r.entryType === "DEBIT") openingDebit += r.amount;
        else openingCredit += r.amount;
      }

      openingBalance =
        selectedAccount.normalBalance === "DEBIT"
          ? openingDebit - openingCredit
          : openingCredit - openingDebit;

      const periodRows = await db
        .select({
          date: journals.date,
          voucherNumber: journals.number,
          voucherType: journals.type,
          journalId: journals.id,
          narration: journals.narration,
          remarks: journalEntries.remarks,
          entryType: journalEntries.entryType,
          amount: journalEntries.amount,
        })
        .from(journalEntries)
        .innerJoin(journals, eq(journalEntries.journalId, journals.id))
        .where(
          and(
            eq(journals.organizationId, orgId),
            eq(journals.status, "POSTED"),
            eq(journalEntries.accountId, selectedAccountId),
            gte(journals.date, fromDate),
            lte(journals.date, toDate),
          ),
        )
        .orderBy(asc(journals.date), asc(journals.number));

      let currentBalance = openingBalance;
      ledgerEntries = periodRows.map((row) => {
        const debit = row.entryType === "DEBIT" ? row.amount : 0;
        const credit = row.entryType === "CREDIT" ? row.amount : 0;

        if (selectedAccount?.normalBalance === "DEBIT") {
          currentBalance += debit - credit;
        } else {
          currentBalance += credit - debit;
        }

        return {
          date: row.date,
          voucherNumber: row.voucherNumber,
          voucherType: row.voucherType,
          journalId: row.journalId,
          narration: row.narration,
          remarks: row.remarks,
          debit,
          credit,
          runningBalance: currentBalance,
        };
      });
    }
  }

  const orgAddrs = await db
    .select()
    .from(organizationAddresses)
    .where(eq(organizationAddresses.organizationId, orgId));

  const defaultAddr = orgAddrs.find((a) => a.isDefault) ?? orgAddrs[0];

  return {
    selectedAccount,
    fromDate: fromDate.toISOString().split("T")[0],
    toDate: toDate.toISOString().split("T")[0],
    openingBalance,
    ledgerEntries,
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
