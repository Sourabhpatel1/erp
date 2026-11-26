import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts } from "$lib/server/db/schemas/accounting";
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

  const groupAccounts = await db
    .select({
      id: accounts.id,
      name: accounts.name,
      code: accounts.code,
      type: accounts.type,
    })
    .from(accounts)
    .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.isGroup, true)))
    .orderBy(asc(accounts.code), asc(accounts.name));

  return {
    groupAccounts,
    rootAccountTypes,
    accountCategories,
    cashFlowCategories,
    balanceTypes,
  };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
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

    const existingName = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.name, name)))
      .limit(1);

    if (existingName.length > 0) {
      return fail(400, { error: `An account named "${name}" already exists in this organization.` });
    }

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
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create account.";
      return fail(500, { error: message });
    }

    throw redirect(303, "/accounting");
  },
};
