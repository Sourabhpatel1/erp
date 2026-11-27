import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  assets,
  assetDepreciationRules,
  assetDepreciationSchedules,
  assetDisposals,
} from "$lib/server/db/schemas/assets";
import { accounts, journals } from "$lib/server/db/schemas/accounting";
import { warehouses } from "$lib/server/db/schemas/inventories";
import {
  postDepreciationSchedule,
  disposeAsset,
} from "$lib/server/assets/asset-service";
import type { AssetDisposalType } from "$lib/enums/assets";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;
  const assetId = params.id;

  const [asset] = await db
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
      depreciationMethod: assets.depreciationMethod,
      depreciationFrequency: assets.depreciationFrequency,
      depreciationRate: assets.depreciationRate,
      usefulLifeMonths: assets.usefulLifeMonths,
      notes: assets.notes,
      disposedAt: assets.disposedAt,
      ruleId: assets.depreciationRuleId,
      ruleName: assetDepreciationRules.name,
      warehouseName: warehouses.name,
      assetAccountName: accounts.name,
    })
    .from(assets)
    .innerJoin(
      assetDepreciationRules,
      eq(assets.depreciationRuleId, assetDepreciationRules.id),
    )
    .innerJoin(accounts, eq(assets.assetAccountId, accounts.id))
    .leftJoin(warehouses, eq(assets.warehouseId, warehouses.id))
    .where(
      and(
        eq(assets.id, assetId),
        eq(assets.organizationId, orgId),
      ),
    )
    .limit(1);

  if (!asset) {
    throw error(404, "Fixed asset not found.");
  }

  const [schedules, disposal, orgAccounts] = await Promise.all([
    db
      .select({
        id: assetDepreciationSchedules.id,
        periodStartDate: assetDepreciationSchedules.periodStartDate,
        periodEndDate: assetDepreciationSchedules.periodEndDate,
        postingDate: assetDepreciationSchedules.postingDate,
        openingBookValue: assetDepreciationSchedules.openingBookValue,
        depreciationAmount: assetDepreciationSchedules.depreciationAmount,
        closingBookValue: assetDepreciationSchedules.closingBookValue,
        status: assetDepreciationSchedules.status,
        journalId: assetDepreciationSchedules.journalId,
        journalNumber: journals.number,
      })
      .from(assetDepreciationSchedules)
      .leftJoin(journals, eq(assetDepreciationSchedules.journalId, journals.id))
      .where(eq(assetDepreciationSchedules.assetId, asset.id))
      .orderBy(asc(assetDepreciationSchedules.periodStartDate)),

    db
      .select()
      .from(assetDisposals)
      .where(eq(assetDisposals.assetId, asset.id))
      .limit(1),

    db
      .select({
        id: accounts.id,
        name: accounts.name,
        code: accounts.code,
        type: accounts.type,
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
    asset,
    schedules,
    disposal: disposal[0] || null,
    accounts: orgAccounts,
  };
};

export const actions: Actions = {
  postSchedule: async ({ request, locals }) => {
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

  dispose: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const disposalType = String(formData.get("disposalType") || "SALE") as AssetDisposalType;
    const disposalDateStr = String(formData.get("disposalDate") || "");
    const proceedsRs = parseFloat(String(formData.get("proceedsAmount") || "0"));
    const expensesRs = parseFloat(String(formData.get("disposalExpenses") || "0"));
    const proceedsAccountId = String(formData.get("proceedsAccountId") || "").trim() || null;
    const reason = String(formData.get("reason") || "").trim() || null;

    if (!disposalDateStr) {
      return fail(400, { error: "Disposal date is required." });
    }

    try {
      await disposeAsset({
        organizationId: locals.org.id,
        assetId: params.id,
        disposalType,
        disposalDate: new Date(disposalDateStr),
        proceedsAmount: Math.round(proceedsRs * 100),
        disposalExpenses: Math.round(expensesRs * 100),
        proceedsAccountId,
        reason,
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to dispose asset.";
      return fail(400, { error: message });
    }
  },

  updateAsset: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });
    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const serialNumber = String(formData.get("serialNumber") || "").trim() || null;
    const notes = String(formData.get("notes") || "").trim() || null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Asset name is required." });
    }

    try {
      await db
        .update(assets)
        .set({ name, serialNumber, notes })
        .where(and(eq(assets.id, params.id), eq(assets.organizationId, locals.org.id)));
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update asset.";
      return fail(400, { error: message });
    }
  },
};
