import { fail, redirect } from "@sveltejs/kit";
import { eq, desc, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  assets,
  assetDepreciationRules,
  assetDepreciationSchedules,
} from "$lib/server/db/schemas/assets";
import { accounts } from "$lib/server/db/schemas/accounting";
import { warehouses } from "$lib/server/db/schemas/inventories";
import {
  createDepreciationRule,
  postDepreciationSchedule,
} from "$lib/server/assets/asset-service";
import type { DepreciationMethod, DepreciationFrequency } from "$lib/enums/assets";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [assetList, ruleList, pendingSchedules, orgAccounts] = await Promise.all([
    db
      .select({
        id: assets.id,
        assetCode: assets.assetCode,
        name: assets.name,
        serialNumber: assets.serialNumber,
        status: assets.status,
        purchaseDate: assets.purchaseDate,
        capitalizedDate: assets.capitalizedDate,
        purchaseCost: assets.purchaseCost,
        salvageValue: assets.salvageValue,
        accumulatedDepreciation: assets.accumulatedDepreciation,
        ruleName: assetDepreciationRules.name,
        depreciationMethod: assets.depreciationMethod,
        warehouseName: warehouses.name,
      })
      .from(assets)
      .innerJoin(
        assetDepreciationRules,
        eq(assets.depreciationRuleId, assetDepreciationRules.id),
      )
      .leftJoin(warehouses, eq(assets.warehouseId, warehouses.id))
      .where(eq(assets.organizationId, orgId))
      .orderBy(desc(assets.capitalizedDate)),

    db
      .select({
        id: assetDepreciationRules.id,
        name: assetDepreciationRules.name,
        code: assetDepreciationRules.code,
        method: assetDepreciationRules.method,
        frequency: assetDepreciationRules.frequency,
        depreciationRate: assetDepreciationRules.depreciationRate,
        usefulLifeMonths: assetDepreciationRules.usefulLifeMonths,
        salvageValuePercent: assetDepreciationRules.salvageValuePercent,
        assetAccountName: accounts.name,
      })
      .from(assetDepreciationRules)
      .innerJoin(accounts, eq(assetDepreciationRules.assetAccountId, accounts.id))
      .where(eq(assetDepreciationRules.organizationId, orgId))
      .orderBy(asc(assetDepreciationRules.name)),

    db
      .select({
        id: assetDepreciationSchedules.id,
        assetId: assetDepreciationSchedules.assetId,
        assetName: assets.name,
        assetCode: assets.assetCode,
        periodStartDate: assetDepreciationSchedules.periodStartDate,
        periodEndDate: assetDepreciationSchedules.periodEndDate,
        postingDate: assetDepreciationSchedules.postingDate,
        openingBookValue: assetDepreciationSchedules.openingBookValue,
        depreciationAmount: assetDepreciationSchedules.depreciationAmount,
        closingBookValue: assetDepreciationSchedules.closingBookValue,
        status: assetDepreciationSchedules.status,
      })
      .from(assetDepreciationSchedules)
      .innerJoin(assets, eq(assetDepreciationSchedules.assetId, assets.id))
      .where(
        and(
          eq(assetDepreciationSchedules.organizationId, orgId),
          eq(assetDepreciationSchedules.status, "PLANNED"),
        ),
      )
      .orderBy(asc(assetDepreciationSchedules.postingDate))
      .limit(50),

    db
      .select({
        id: accounts.id,
        name: accounts.name,
        code: accounts.code,
        type: accounts.type,
        subType: accounts.subType,
      })
      .from(accounts)
      .where(
        and(
          eq(accounts.organizationId, orgId),
          eq(accounts.isGroup, false),
        ),
      )
      .orderBy(asc(accounts.name)),
  ]);

  return {
    assets: assetList,
    rules: ruleList,
    pendingSchedules,
    accounts: orgAccounts,
  };
};

export const actions: Actions = {
  createRule: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const method = String(formData.get("method") || "WRITTEN_DOWN_VALUE") as DepreciationMethod;
    const frequency = String(formData.get("frequency") || "MONTHLY") as DepreciationFrequency;
    const ratePercent = parseFloat(String(formData.get("depreciationRate") || "0"));
    const usefulLifeMonths = parseInt(String(formData.get("usefulLifeMonths") || "60"), 10);
    const salvagePercent = parseFloat(String(formData.get("salvageValuePercent") || "5"));
    const assetAccountId = String(formData.get("assetAccountId") || "");
    const accumulatedDepreciationAccountId = String(formData.get("accumulatedDepreciationAccountId") || "");
    const depreciationExpenseAccountId = String(formData.get("depreciationExpenseAccountId") || "");
    const description = String(formData.get("description") || "").trim() || null;

    if (!name || !assetAccountId || !accumulatedDepreciationAccountId || !depreciationExpenseAccountId) {
      return fail(400, { error: "Please fill in rule name and all three financial accounts." });
    }

    try {
      await createDepreciationRule({
        organizationId: locals.org.id,
        name,
        code,
        method,
        frequency,
        depreciationRate: Math.round(ratePercent * 100), // bps
        usefulLifeMonths: isNaN(usefulLifeMonths) ? null : usefulLifeMonths,
        salvageValuePercent: Math.round(salvagePercent * 100),
        assetAccountId,
        accumulatedDepreciationAccountId,
        depreciationExpenseAccountId,
        description,
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create depreciation rule.";
      return fail(400, { error: message });
    }
  },

  postDepreciation: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const scheduleId = String(formData.get("scheduleId") || "");

    if (!scheduleId) return fail(400, { error: "Schedule ID is required." });

    try {
      await postDepreciationSchedule(scheduleId, locals.org.id);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to post depreciation schedule.";
      return fail(400, { error: message });
    }
  },
};
