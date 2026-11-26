import { eq, and, asc, lt, gte, lte } from "drizzle-orm";
import { db } from "../db";
import { accounts, journals, journalEntries } from "../db/schemas/accounting";

export interface CashFlowLineItem {
  accountId: string;
  code: string | null;
  name: string;
  subType: string;
  amount: number; // positive = cash inflow, negative = cash outflow (in paise)
}

export interface CashFlowReport {
  fromDate: string;
  toDate: string;
  openingCash: number;
  closingCash: number;
  actualNetCashChange: number;
  netProfit: number;
  operatingNonCashItems: CashFlowLineItem[];
  workingCapitalItems: CashFlowLineItem[];
  investingItems: CashFlowLineItem[];
  financingItems: CashFlowLineItem[];
  totalOperatingNonCash: number;
  totalWorkingCapital: number;
  netCashFromOperating: number;
  netCashFromInvesting: number;
  netCashFromFinancing: number;
  computedNetCashChange: number;
  isReconciled: boolean;
}

export async function generateCashFlowStatement(
  organizationId: string,
  fromDate: Date,
  toDate: Date,
): Promise<CashFlowReport> {
  const toEnd = new Date(toDate);
  toEnd.setHours(23, 59, 59, 999);

  const fromStart = new Date(fromDate);
  fromStart.setHours(0, 0, 0, 0);

  const orgAccounts = await db
    .select({
      id: accounts.id,
      code: accounts.code,
      name: accounts.name,
      type: accounts.type,
      subType: accounts.subType,
      cashFlowType: accounts.cashFlowType,
    })
    .from(accounts)
    .where(and(eq(accounts.organizationId, organizationId), eq(accounts.isGroup, false)))
    .orderBy(asc(accounts.code), asc(accounts.name));

  const isCashAccount = (acc: (typeof orgAccounts)[number]) =>
    acc.cashFlowType === "CASH_EQUIVALENT" ||
    acc.subType === "CASH" ||
    acc.subType === "BANK";

  const cashAccountIds = new Set(orgAccounts.filter(isCashAccount).map((a) => a.id));

  // 1. Opening cash balance (posted entries strictly before fromStart)
  const openingRows = await db
    .select({
      accountId: journalEntries.accountId,
      entryType: journalEntries.entryType,
      amount: journalEntries.amount,
    })
    .from(journalEntries)
    .innerJoin(journals, eq(journalEntries.journalId, journals.id))
    .where(
      and(
        eq(journals.organizationId, organizationId),
        eq(journals.status, "POSTED"),
        lt(journals.date, fromStart),
      ),
    );

  let openingCash = 0;
  for (const row of openingRows) {
    if (cashAccountIds.has(row.accountId)) {
      openingCash += row.entryType === "DEBIT" ? row.amount : -row.amount;
    }
  }

  // 2. Period posted entries within [fromStart, toEnd]
  const periodRows = await db
    .select({
      accountId: journalEntries.accountId,
      entryType: journalEntries.entryType,
      amount: journalEntries.amount,
    })
    .from(journalEntries)
    .innerJoin(journals, eq(journalEntries.journalId, journals.id))
    .where(
      and(
        eq(journals.organizationId, organizationId),
        eq(journals.status, "POSTED"),
        gte(journals.date, fromStart),
        lte(journals.date, toEnd),
      ),
    );

  // Track (credit - debit) for non-cash accounts and (debit - credit) for cash accounts
  const nonCashCreditMinusDebit = new Map<string, number>();
  let periodCashDelta = 0;

  for (const row of periodRows) {
    if (cashAccountIds.has(row.accountId)) {
      periodCashDelta += row.entryType === "DEBIT" ? row.amount : -row.amount;
    } else {
      const prev = nonCashCreditMinusDebit.get(row.accountId) ?? 0;
      const delta = row.entryType === "CREDIT" ? row.amount : -row.amount;
      nonCashCreditMinusDebit.set(row.accountId, prev + delta);
    }
  }

  const closingCash = openingCash + periodCashDelta;

  let netProfit = 0;
  const operatingNonCashItems: CashFlowLineItem[] = [];
  const workingCapitalItems: CashFlowLineItem[] = [];
  const investingItems: CashFlowLineItem[] = [];
  const financingItems: CashFlowLineItem[] = [];

  for (const acc of orgAccounts) {
    if (cashAccountIds.has(acc.id)) continue;
    const amt = nonCashCreditMinusDebit.get(acc.id) ?? 0;

    if (acc.type === "REVENUES" || acc.type === "EXPENSES") {
      // Revenues have credit normal balance (+), Expenses have debit normal balance (-)
      netProfit += amt;
      continue;
    }

    if (amt === 0) continue;

    const item: CashFlowLineItem = {
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      subType: acc.subType,
      amount: amt,
    };

    if (acc.cashFlowType === "INVESTING") {
      investingItems.push(item);
    } else if (acc.cashFlowType === "FINANCING") {
      financingItems.push(item);
    } else if (
      acc.cashFlowType === "OPERATING_NON_CASH" ||
      acc.cashFlowType === "NON_CASH_GAIN_LOSS" ||
      acc.subType === "ACCUMULATED_DEPRECIATION"
    ) {
      operatingNonCashItems.push(item);
    } else {
      workingCapitalItems.push(item);
    }
  }

  const totalOperatingNonCash = operatingNonCashItems.reduce((s, i) => s + i.amount, 0);
  const totalWorkingCapital = workingCapitalItems.reduce((s, i) => s + i.amount, 0);
  const netCashFromOperating = netProfit + totalOperatingNonCash + totalWorkingCapital;
  const netCashFromInvesting = investingItems.reduce((s, i) => s + i.amount, 0);
  const netCashFromFinancing = financingItems.reduce((s, i) => s + i.amount, 0);
  const computedNetCashChange =
    netCashFromOperating + netCashFromInvesting + netCashFromFinancing;

  return {
    fromDate: fromStart.toISOString().split("T")[0],
    toDate: toEnd.toISOString().split("T")[0],
    openingCash,
    closingCash,
    actualNetCashChange: periodCashDelta,
    netProfit,
    operatingNonCashItems,
    workingCapitalItems,
    investingItems,
    financingItems,
    totalOperatingNonCash,
    totalWorkingCapital,
    netCashFromOperating,
    netCashFromInvesting,
    netCashFromFinancing,
    computedNetCashChange,
    isReconciled: computedNetCashChange === periodCashDelta,
  };
}
