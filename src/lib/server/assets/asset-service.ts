import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../db";
import {
  assets,
  assetDepreciationRules,
  assetDepreciationSchedules,
  assetDisposals,
  type Asset,
  type AssetDepreciationRule,
  type AssetDepreciationSchedule,
} from "../db/schemas/assets";
import { accounts } from "../db/schemas/accounting";
import { createJournalVoucher } from "../accounting/journal-service";
import type {
  DepreciationMethod,
  DepreciationFrequency,
  AssetDisposalType,
} from "$lib/enums/assets";

export interface CreateDepreciationRuleInput {
  organizationId: string;
  name: string;
  code?: string | null;
  method: DepreciationMethod;
  frequency: DepreciationFrequency;
  depreciationRate: number; // bps (e.g. 1500 = 15%)
  usefulLifeMonths?: number | null;
  salvageValuePercent?: number; // bps
  assetAccountId: string;
  accumulatedDepreciationAccountId: string;
  depreciationExpenseAccountId: string;
  description?: string | null;
}

export async function createDepreciationRule(
  input: CreateDepreciationRuleInput,
): Promise<AssetDepreciationRule> {
  const [rule] = await db
    .insert(assetDepreciationRules)
    .values({
      organizationId: input.organizationId,
      name: input.name,
      code: input.code ?? null,
      method: input.method,
      frequency: input.frequency,
      depreciationRate: input.depreciationRate,
      usefulLifeMonths: input.usefulLifeMonths ?? null,
      salvageValuePercent: input.salvageValuePercent ?? 0,
      assetAccountId: input.assetAccountId,
      accumulatedDepreciationAccountId: input.accumulatedDepreciationAccountId,
      depreciationExpenseAccountId: input.depreciationExpenseAccountId,
      description: input.description ?? null,
    })
    .returning();

  return rule;
}

export interface CreateAssetInput {
  organizationId: string;
  assetCode?: string;
  name: string;
  serialNumber?: string | null;
  warehouseId?: string | null;
  purchaseDate: Date;
  capitalizedDate: Date;
  purchaseCost: number; // paise
  salvageValue?: number; // paise
  depreciationRuleId: string;
  notes?: string | null;
}

export async function getNextAssetCode(organizationId: string): Promise<string> {
  const prefix = "AST";
  const year = new Date().getFullYear();
  const searchPattern = `${prefix}-${year}-%`;

  const lastAssets = await db
    .select({ assetCode: assets.assetCode })
    .from(assets)
    .where(
      and(
        eq(assets.organizationId, organizationId),
        sql`${assets.assetCode} LIKE ${searchPattern}`,
      ),
    )
    .orderBy(desc(assets.assetCode))
    .limit(1);

  let nextSeq = 1;
  if (lastAssets.length > 0) {
    const parts = lastAssets[0].assetCode.split("-");
    const num = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(num)) nextSeq = num + 1;
  }

  return `${prefix}-${year}-${String(nextSeq).padStart(4, "0")}`;
}

/**
 * Register a new Fixed Asset and generate planned depreciation schedules.
 */
export async function createAsset(input: CreateAssetInput): Promise<Asset> {
  const assetCode =
    input.assetCode || (await getNextAssetCode(input.organizationId));

  // Fetch depreciation rule to populate account links and parameters
  const [rule] = await db
    .select()
    .from(assetDepreciationRules)
    .where(eq(assetDepreciationRules.id, input.depreciationRuleId))
    .limit(1);

  if (!rule) {
    throw new Error("Specified depreciation rule does not exist.");
  }

  const salvage =
    input.salvageValue ??
    Math.round((input.purchaseCost * rule.salvageValuePercent) / 10000);

  const [asset] = await db
    .insert(assets)
    .values({
      organizationId: input.organizationId,
      assetCode,
      name: input.name,
      serialNumber: input.serialNumber ?? null,
      warehouseId: input.warehouseId ?? null,
      purchaseDate: input.purchaseDate,
      capitalizedDate: input.capitalizedDate,
      purchaseCost: input.purchaseCost,
      salvageValue: salvage,
      depreciationRuleId: rule.id,
      depreciationMethod: rule.method,
      depreciationFrequency: rule.frequency,
      depreciationRate: rule.depreciationRate,
      usefulLifeMonths: rule.usefulLifeMonths,
      assetAccountId: rule.assetAccountId,
      accumulatedDepreciationAccountId: rule.accumulatedDepreciationAccountId,
      depreciationExpenseAccountId: rule.depreciationExpenseAccountId,
      accumulatedDepreciation: 0,
      status: "ACTIVE",
      notes: input.notes ?? null,
    })
    .returning();

  // Generate depreciation schedule
  await generateDepreciationSchedulesForAsset(asset, rule);

  return asset;
}

/**
 * Generate planned depreciation schedule rows based on straight-line or written-down value.
 */
export async function generateDepreciationSchedulesForAsset(
  asset: Asset,
  rule: AssetDepreciationRule,
): Promise<void> {
  if (rule.method === "NONE") return;

  const depreciableAmount = asset.purchaseCost - asset.salvageValue;
  if (depreciableAmount <= 0) return;

  const monthsStep =
    rule.frequency === "MONTHLY" ? 1 : rule.frequency === "QUARTERLY" ? 3 : 12;
  const totalMonths = rule.usefulLifeMonths || 60; // Default 5 years if unspecified
  const periods = Math.ceil(totalMonths / monthsStep);

  let currentBookValue = asset.purchaseCost;
  const startDate = new Date(asset.capitalizedDate);

  const schedulesToInsert = [];

  for (let i = 0; i < periods; i++) {
    const periodStart = new Date(startDate);
    periodStart.setMonth(periodStart.getMonth() + i * monthsStep);

    const periodEnd = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + monthsStep);
    periodEnd.setDate(periodEnd.getDate() - 1);

    const postingDate = new Date(periodEnd);

    let depAmount = 0;
    if (rule.method === "STRAIGHT_LINE") {
      depAmount = Math.round(depreciableAmount / periods);
    } else {
      // Written-Down Value (WDV)
      const annualRate = rule.depreciationRate / 10000;
      const periodRate = annualRate * (monthsStep / 12);
      depAmount = Math.round((currentBookValue - asset.salvageValue) * periodRate);
    }

    // Ensure we don't depreciate below salvage value
    if (currentBookValue - depAmount < asset.salvageValue) {
      depAmount = Math.max(0, currentBookValue - asset.salvageValue);
    }

    if (depAmount <= 0 && i > 0) break;

    const closingBookValue = currentBookValue - depAmount;

    schedulesToInsert.push({
      organizationId: asset.organizationId,
      assetId: asset.id,
      periodStartDate: periodStart,
      periodEndDate: periodEnd,
      postingDate,
      method: rule.method,
      rateBps: rule.depreciationRate,
      openingBookValue: currentBookValue,
      depreciationAmount: depAmount,
      closingBookValue,
      status: "PLANNED" as const,
    });

    currentBookValue = closingBookValue;
    if (currentBookValue <= asset.salvageValue) break;
  }

  if (schedulesToInsert.length > 0) {
    await db.insert(assetDepreciationSchedules).values(schedulesToInsert);
  }
}

/**
 * Post a depreciation schedule row to General Ledger:
 * Debit: Depreciation Expense
 * Credit: Accumulated Depreciation
 */
export async function postDepreciationSchedule(
  scheduleId: string,
  organizationId: string,
): Promise<AssetDepreciationSchedule> {
  const [schedule] = await db
    .select()
    .from(assetDepreciationSchedules)
    .where(
      and(
        eq(assetDepreciationSchedules.id, scheduleId),
        eq(assetDepreciationSchedules.organizationId, organizationId),
      ),
    )
    .limit(1);

  if (!schedule) throw new Error("Depreciation schedule not found.");
  if (schedule.status === "POSTED") return schedule;

  const [asset] = await db
    .select()
    .from(assets)
    .where(eq(assets.id, schedule.assetId))
    .limit(1);

  if (!asset) throw new Error("Asset not found for schedule.");

  // Post Journal Voucher
  const { journal } = await createJournalVoucher({
    organizationId,
    type: "JOURNAL",
    date: schedule.postingDate,
    narration: `Depreciation on ${asset.name} (${asset.assetCode}) for period ending ${schedule.periodEndDate.toISOString().split("T")[0]}`,
    referenceDoc: asset.assetCode,
    referenceDocId: asset.id,
    lines: [
      {
        accountId: asset.depreciationExpenseAccountId,
        entryType: "DEBIT",
        amount: schedule.depreciationAmount,
        remarks: `Depreciation expense on ${asset.name}`,
      },
      {
        accountId: asset.accumulatedDepreciationAccountId,
        entryType: "CREDIT",
        amount: schedule.depreciationAmount,
        remarks: `Accumulated depreciation on ${asset.name}`,
      },
    ],
    postImmediately: true,
  });

  // Update schedule status
  const [postedSchedule] = await db
    .update(assetDepreciationSchedules)
    .set({
      status: "POSTED",
      postedAt: new Date(),
      journalId: journal.id,
    })
    .where(eq(assetDepreciationSchedules.id, schedule.id))
    .returning();

  // Update asset accumulated depreciation
  const newAccDep = asset.accumulatedDepreciation + schedule.depreciationAmount;
  const isFullyDepreciated =
    asset.purchaseCost - newAccDep <= asset.salvageValue;

  await db
    .update(assets)
    .set({
      accumulatedDepreciation: newAccDep,
      status: isFullyDepreciated ? "FULLY_DEPRECIATED" : "ACTIVE",
    })
    .where(eq(assets.id, asset.id));

  return postedSchedule;
}

export interface DisposeAssetInput {
  organizationId: string;
  assetId: string;
  disposalType: AssetDisposalType;
  disposalDate: Date;
  proceedsAmount: number; // paise
  disposalExpenses?: number; // paise
  proceedsAccountId?: string | null;
  gainOrLossAccountId?: string | null;
  reason?: string | null;
}

/**
 * Dispose of an asset (Sale, Scrap, Write-off) and post GL entries.
 */
export async function disposeAsset(input: DisposeAssetInput): Promise<void> {
  const [asset] = await db
    .select()
    .from(assets)
    .where(
      and(
        eq(assets.id, input.assetId),
        eq(assets.organizationId, input.organizationId),
      ),
    )
    .limit(1);

  if (!asset) throw new Error("Asset not found.");
  if (asset.status === "DISPOSED") throw new Error("Asset is already disposed.");

  const grossCost = asset.purchaseCost;
  const accDep = asset.accumulatedDepreciation;
  const netBookValue = grossCost - accDep;
  const proceeds = input.proceedsAmount || 0;
  const expenses = input.disposalExpenses || 0;
  const netProceeds = proceeds - expenses;
  const gainOrLoss = netProceeds - netBookValue; // Positive = Gain, Negative = Loss

  // Resolve gain/loss account
  let gainOrLossAccountId = input.gainOrLossAccountId;
  if (!gainOrLossAccountId) {
    const [fallback] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.organizationId, input.organizationId),
          eq(
            accounts.subType,
            gainOrLoss >= 0 ? "OTHER_INCOME" : "OPERATING_EXPENSES",
          ),
        ),
      )
      .limit(1);
    gainOrLossAccountId = fallback?.id;
  }

  // Build Journal Entries:
  // 1. Credit Fixed Asset Account for gross cost
  // 2. Debit Accumulated Depreciation for accumulated dep
  // 3. Debit Cash/Bank for proceeds (if any)
  // 4. Debit/Credit Gain/Loss on Disposal
  const journalLines: {
    accountId: string;
    entryType: "DEBIT" | "CREDIT";
    amount: number;
    remarks: string;
  }[] = [];

  // 1. Remove Asset Cost
  journalLines.push({
    accountId: asset.assetAccountId,
    entryType: "CREDIT",
    amount: grossCost,
    remarks: `Derecognition of asset ${asset.name} (${asset.assetCode})`,
  });

  // 2. Clear Accumulated Depreciation
  if (accDep > 0) {
    journalLines.push({
      accountId: asset.accumulatedDepreciationAccountId,
      entryType: "DEBIT",
      amount: accDep,
      remarks: `Clear accumulated depreciation on disposal of ${asset.name}`,
    });
  }

  // 3. Debit Proceeds
  if (proceeds > 0 && input.proceedsAccountId) {
    journalLines.push({
      accountId: input.proceedsAccountId,
      entryType: "DEBIT",
      amount: proceeds,
      remarks: `Disposal proceeds for ${asset.name}`,
    });
  }

  // 4. Gain or Loss Balancing Entry
  if (gainOrLoss !== 0 && gainOrLossAccountId) {
    if (gainOrLoss > 0) {
      // Gain: Credit Income
      journalLines.push({
        accountId: gainOrLossAccountId,
        entryType: "CREDIT",
        amount: gainOrLoss,
        remarks: `Gain on disposal of ${asset.name}`,
      });
    } else {
      // Loss: Debit Expense
      journalLines.push({
        accountId: gainOrLossAccountId,
        entryType: "DEBIT",
        amount: Math.abs(gainOrLoss),
        remarks: `Loss on disposal of ${asset.name}`,
      });
    }
  }

  const { journal } = await createJournalVoucher({
    organizationId: input.organizationId,
    type: "JOURNAL",
    date: input.disposalDate,
    narration: `Disposal of ${asset.name} (${asset.assetCode}) via ${input.disposalType}`,
    referenceDoc: asset.assetCode,
    referenceDocId: asset.id,
    lines: journalLines,
    postImmediately: true,
  });

  // Record disposal
  await db.insert(assetDisposals).values({
    organizationId: input.organizationId,
    assetId: asset.id,
    disposalType: input.disposalType,
    disposalDate: input.disposalDate,
    grossCostAtDisposal: grossCost,
    accumulatedDepreciationAtDisposal: accDep,
    netBookValue,
    proceedsAmount: proceeds,
    disposalExpenses: expenses,
    gainOrLossAmount: gainOrLoss,
    gainOrLossAccountId,
    journalId: journal.id,
    reason: input.reason ?? null,
  });

  // Update asset status
  await db
    .update(assets)
    .set({
      status: "DISPOSED",
      disposedAt: input.disposalDate,
    })
    .where(eq(assets.id, asset.id));
}
