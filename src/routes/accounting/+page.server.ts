import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc, count, sql } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journals, journalEntries } from "$lib/server/db/schemas/accounting";
import {
  rootAccountTypes,
  accountCategories,
  cashFlowCategories,
  balanceTypes,
  type RootAccountType,
  type AccountCategory,
  type CashFlowCategory,
  type BalanceType,
} from "$lib/enums/accounting";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [orgAccounts, balanceRows] = await Promise.all([
    db
      .select()
      .from(accounts)
      .where(eq(accounts.organizationId, orgId))
      .orderBy(asc(accounts.code), asc(accounts.name)),
    db
      .select({
        accountId: journalEntries.accountId,
        netDebitMinusCredit: sql<number>`COALESCE(SUM(CASE WHEN ${journalEntries.entryType} = 'DEBIT' THEN ${journalEntries.amount} ELSE -${journalEntries.amount} END), 0)`,
      })
      .from(journalEntries)
      .innerJoin(journals, eq(journalEntries.journalId, journals.id))
      .where(and(eq(journals.organizationId, orgId), eq(journals.status, "POSTED")))
      .groupBy(journalEntries.accountId),
  ]);

  const rawNetMap = new Map<string, number>();
  for (const row of balanceRows) {
    rawNetMap.set(row.accountId, Number(row.netDebitMinusCredit) || 0);
  }

  // Build parent -> children map to roll up group balances in O(N)
  const childrenByParent = new Map<string, string[]>();
  const accountById = new Map<string, (typeof orgAccounts)[number]>();
  for (const acc of orgAccounts) {
    accountById.set(acc.id, acc);
    if (acc.parentId) {
      const list = childrenByParent.get(acc.parentId) ?? [];
      list.push(acc.id);
      childrenByParent.set(acc.parentId, list);
    }
  }

  const netMemo = new Map<string, number>();
  function getNetDebitMinusCredit(id: string): number {
    const cached = netMemo.get(id);
    if (cached !== undefined) return cached;
    let total = rawNetMap.get(id) ?? 0;
    for (const childId of childrenByParent.get(id) ?? []) {
      total += getNetDebitMinusCredit(childId);
    }
    netMemo.set(id, total);
    return total;
  }

  const accountsWithBalances = orgAccounts.map((acc) => {
    const netDrCr = getNetDebitMinusCredit(acc.id);
    const balance = acc.normalBalance === "CREDIT" ? -netDrCr : netDrCr;
    return {
      ...acc,
      balance,
      netDrCr,
    };
  });

  return {
    accounts: accountsWithBalances,
    rootAccountTypes,
    accountCategories,
    cashFlowCategories,
    balanceTypes,
  };
};

export const actions: Actions = {
  createAccount: async ({ request, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const type = String(formData.get("type") || "") as RootAccountType;
    const subType = String(formData.get("subType") || "") as AccountCategory;
    const cashFlowType = String(formData.get("cashFlowType") || "") as CashFlowCategory;
    const normalBalance = String(formData.get("normalBalance") || "") as BalanceType;
    const isGroup = formData.get("isGroup") === "on";
    const parentId = String(formData.get("parentId") || "").trim() || null;
    const description = String(formData.get("description") || "").trim() || null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Account name is required." });
    }

    if (!rootAccountTypes.includes(type)) {
      return fail(400, { error: "Valid root account type is required." });
    }

    if (!cashFlowCategories.includes(cashFlowType)) {
      return fail(400, { error: "Valid cash flow category is required." });
    }

    if (!balanceTypes.includes(normalBalance)) {
      return fail(400, { error: "Valid normal balance (Debit/Credit) is required." });
    }

    // Name uniqueness within organization
    const existingName = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.name, name)))
      .limit(1);

    if (existingName.length > 0) {
      return fail(400, { error: `An account named "${name}" already exists in this organization.` });
    }

    // Code uniqueness within organization (if provided)
    if (code) {
      const existingCode = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.code, code)))
        .limit(1);

      if (existingCode.length > 0) {
        return fail(400, { error: `Account code "${code}" is already in use.` });
      }
    }

    try {
      await db.insert(accounts).values({
        organizationId: locals.org.id,
        parentId,
        name,
        code,
        type,
        subType,
        cashFlowType,
        normalBalance,
        isGroup,
        isActive: true,
        description,
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create account.";
      return fail(500, { error: message });
    }
  },

  deleteAccount: async ({ request, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const accountId = String(formData.get("accountId") || "");

    if (!accountId) {
      return fail(400, { error: "Account ID is required." });
    }

    // Check if account has child accounts
    const [{ childCount }] = await db
      .select({ childCount: count() })
      .from(accounts)
      .where(eq(accounts.parentId, accountId));

    if (childCount > 0) {
      return fail(400, { error: "Cannot delete an account group that contains sub-accounts." });
    }

    // Check if account has journal entries
    const [{ entryCount }] = await db
      .select({ entryCount: count() })
      .from(journalEntries)
      .where(eq(journalEntries.accountId, accountId));

    if (entryCount > 0) {
      return fail(400, { error: "Cannot delete an account with existing journal entry transactions. You may deactivate it instead." });
    }

    await db
      .delete(accounts)
      .where(and(eq(accounts.id, accountId), eq(accounts.organizationId, locals.org.id)));

    return { success: true };
  },

  toggleActive: async ({ request, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const accountId = String(formData.get("accountId") || "");
    const nextActive = formData.get("nextActive") === "true";

    if (!accountId) {
      return fail(400, { error: "Account ID is required." });
    }

    await db
      .update(accounts)
      .set({ isActive: nextActive, updatedAt: new Date() })
      .where(and(eq(accounts.id, accountId), eq(accounts.organizationId, locals.org.id)));

    return {
      success: true,
      message: nextActive ? "Account activated." : "Account deactivated.",
    };
  },
};
