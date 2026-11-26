import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc, ne, count } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journalEntries } from "$lib/server/db/schemas/accounting";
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

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const [account] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.id, params.id), eq(accounts.organizationId, locals.org.id)))
    .limit(1);

  if (!account) {
    throw error(404, "Ledger account not found.");
  }

  const groupAccounts = await db
    .select({
      id: accounts.id,
      name: accounts.name,
      code: accounts.code,
      type: accounts.type,
    })
    .from(accounts)
    .where(
      and(
        eq(accounts.organizationId, locals.org.id),
        eq(accounts.isGroup, true),
        ne(accounts.id, params.id),
      ),
    )
    .orderBy(asc(accounts.code), asc(accounts.name));

  return {
    account,
    groupAccounts,
    rootAccountTypes,
    accountCategories,
    cashFlowCategories,
    balanceTypes,
  };
};

export const actions: Actions = {
  update: async ({ request, params, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const [existingAccount] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.id, params.id), eq(accounts.organizationId, locals.org.id)))
      .limit(1);

    if (!existingAccount) {
      return fail(404, { error: "Account not found." });
    }

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const type = String(formData.get("type") || "") as RootAccountType;
    const subType = String(formData.get("subType") || "") as AccountCategory;
    const cashFlowType = String(formData.get("cashFlowType") || "") as CashFlowCategory;
    const normalBalance = String(formData.get("normalBalance") || "") as BalanceType;
    const isGroup = formData.get("isGroup") === "on";
    const isActive = formData.get("isActive") === "on";
    const parentId = String(formData.get("parentId") || "").trim() || null;
    const description = String(formData.get("description") || "").trim() || null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Account name is required (min 2 characters)." });
    }

    if (!rootAccountTypes.includes(type)) {
      return fail(400, { error: "Valid root account type is required." });
    }

    if (!subType) {
      return fail(400, { error: "Financial sub-category is required." });
    }

    if (!cashFlowCategories.includes(cashFlowType)) {
      return fail(400, { error: "Valid cash flow category is required." });
    }

    if (!balanceTypes.includes(normalBalance)) {
      return fail(400, { error: "Valid normal balance (Debit/Credit) is required." });
    }

    if (parentId === params.id) {
      return fail(400, { error: "An account cannot be its own parent group." });
    }

    // Name uniqueness excluding self
    const duplicateName = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.organizationId, locals.org.id),
          eq(accounts.name, name),
          ne(accounts.id, params.id),
        ),
      )
      .limit(1);

    if (duplicateName.length > 0) {
      return fail(400, { error: `An account named "${name}" already exists.` });
    }

    // Code uniqueness excluding self
    if (code) {
      const duplicateCode = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.organizationId, locals.org.id),
            eq(accounts.code, code),
            ne(accounts.id, params.id),
          ),
        )
        .limit(1);

      if (duplicateCode.length > 0) {
        return fail(400, { error: `Account code "${code}" is already in use.` });
      }
    }

    // Prevent toggling isGroup if incompatible with existing children or journal entries
    if (existingAccount.isGroup && !isGroup) {
      const [{ childCount }] = await db
        .select({ childCount: count() })
        .from(accounts)
        .where(eq(accounts.parentId, params.id));
      if (childCount > 0) {
        return fail(400, {
          error: "Cannot convert this group to a ledger account while it has sub-accounts.",
        });
      }
    } else if (!existingAccount.isGroup && isGroup) {
      const [{ entryCount }] = await db
        .select({ entryCount: count() })
        .from(journalEntries)
        .where(eq(journalEntries.accountId, params.id));
      if (entryCount > 0) {
        return fail(400, {
          error: "Cannot convert a ledger account with posted journal entries into a group.",
        });
      }
    }

    try {
      await db
        .update(accounts)
        .set({
          parentId,
          name,
          code,
          type,
          subType,
          cashFlowType,
          normalBalance,
          isGroup,
          isActive,
          description,
          updatedAt: new Date(),
        })
        .where(and(eq(accounts.id, params.id), eq(accounts.organizationId, locals.org.id)));

      return { success: true, message: "Account updated successfully." };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update account.";
      return fail(500, { error: message });
    }
  },
};
