import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { db } from "../db";
import { customers, vendors } from "../db/schemas/parties";
import { salesDocs, salesDocLineItems } from "../db/schemas/sales";
import { purchaseDocs, purchaseDocLineItems } from "../db/schemas/purchase";
import { accounts, journals, journalEntries } from "../db/schemas/accounting";
import { taxes } from "../db/schemas/taxes";

export interface PartyLedgerEntry {
  date: Date;
  number: string;
  type: string;
  narration: string;
  debit: number;
  credit: number;
  runningBalance: number;
  href: string;
}

export interface PartyLedgerSummary {
  totalDebit: number;
  totalCredit: number;
  balance: number; // Customer: Dr - Cr (Receivable); Vendor: Cr - Dr (Payable)
  linkedAccountName: string | null;
  linkedAccountCode: string | null;
  linkedAccountBalance: number;
  isDedicatedAccount: boolean;
  entries: PartyLedgerEntry[];
}

function computeDocTotals(
  lines: {
    docId: string;
    price: number;
    quantity: number;
    discountAmount: number;
    taxRateBps: number;
  }[],
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const l of lines) {
    const net = l.price * l.quantity - (l.discountAmount || 0);
    const tax = Math.round((net * (l.taxRateBps || 0)) / 10000);
    totals.set(l.docId, (totals.get(l.docId) ?? 0) + net + tax);
  }
  return totals;
}

export async function getCustomerLedger(
  organizationId: string,
  customerId: string,
): Promise<PartyLedgerSummary> {
  const [customer] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.id, customerId), eq(customers.organizationId, organizationId)))
    .limit(1);

  if (!customer) {
    return {
      totalDebit: 0,
      totalCredit: 0,
      balance: 0,
      linkedAccountName: null,
      linkedAccountCode: null,
      linkedAccountBalance: 0,
      isDedicatedAccount: false,
      entries: [],
    };
  }

  let linkedAccountName: string | null = null;
  let linkedAccountCode: string | null = null;
  let linkedAccountBalance = 0;
  let isDedicatedAccount = false;

  if (customer.accountId) {
    const [acc] = await db
      .select()
      .from(accounts)
      .where(eq(accounts.id, customer.accountId))
      .limit(1);
    if (acc) {
      linkedAccountName = acc.name;
      linkedAccountCode = acc.code;

      const [otherCust, otherVend] = await Promise.all([
        db
          .select({ id: customers.id })
          .from(customers)
          .where(
            and(
              eq(customers.organizationId, organizationId),
              eq(customers.accountId, acc.id),
              ne(customers.id, customer.id),
            ),
          )
          .limit(1),
        db
          .select({ id: vendors.id })
          .from(vendors)
          .where(
            and(
              eq(vendors.organizationId, organizationId),
              eq(vendors.accountId, acc.id),
            ),
          )
          .limit(1),
      ]);
      isDedicatedAccount = otherCust.length === 0 && otherVend.length === 0;

      const accLines = await db
        .select({
          journalId: journals.id,
          journalNumber: journals.number,
          journalType: journals.type,
          date: journals.date,
          narration: journals.narration,
          entryType: journalEntries.entryType,
          amount: journalEntries.amount,
        })
        .from(journalEntries)
        .innerJoin(journals, eq(journalEntries.journalId, journals.id))
        .where(
          and(
            eq(journals.organizationId, organizationId),
            eq(journals.status, "POSTED"),
            eq(journalEntries.accountId, acc.id),
          ),
        )
        .orderBy(asc(journals.date), asc(journals.createdAt));

      for (const l of accLines) {
        linkedAccountBalance += l.entryType === "DEBIT" ? l.amount : -l.amount;
      }

      if (isDedicatedAccount) {
        let running = 0;
        let totalDebit = 0;
        let totalCredit = 0;
        const entries: PartyLedgerEntry[] = accLines.map((l) => {
          const debit = l.entryType === "DEBIT" ? l.amount : 0;
          const credit = l.entryType === "CREDIT" ? l.amount : 0;
          totalDebit += debit;
          totalCredit += credit;
          running += debit - credit;
          return {
            date: l.date,
            number: l.journalNumber,
            type: l.journalType,
            narration: l.narration,
            debit,
            credit,
            runningBalance: running,
            href: `/accounting/journals/${l.journalId}`,
          };
        });

        return {
          totalDebit,
          totalCredit,
          balance: totalDebit - totalCredit,
          linkedAccountName,
          linkedAccountCode,
          linkedAccountBalance,
          isDedicatedAccount,
          entries,
        };
      }
    }
  }

  // Shared control account: build sub-ledger from posted Sales Docs + matching Receipt/Journal vouchers
  const postedDocs = await db
    .select()
    .from(salesDocs)
    .where(
      and(
        eq(salesDocs.organizationId, organizationId),
        eq(salesDocs.customerId, customerId),
        eq(salesDocs.status, "POSTED"),
      ),
    )
    .orderBy(asc(salesDocs.date), asc(salesDocs.createdAt));

  const docIds = postedDocs.map((d) => d.id);
  const docTotals = new Map<string, number>();

  if (docIds.length > 0) {
    const rawLines = await db
      .select({
        docId: salesDocLineItems.salesDocId,
        price: salesDocLineItems.price,
        quantity: salesDocLineItems.quantity,
        discountAmount: salesDocLineItems.discountAmount,
        taxRate: salesDocLineItems.taxRate,
        taxTableRate: taxes.rateBps,
      })
      .from(salesDocLineItems)
      .leftJoin(taxes, eq(salesDocLineItems.taxId, taxes.id))
      .where(inArray(salesDocLineItems.salesDocId, docIds));

    for (const [k, v] of computeDocTotals(
      rawLines.map((l) => ({
        docId: l.docId,
        price: l.price,
        quantity: l.quantity,
        discountAmount: l.discountAmount,
        taxRateBps: l.taxTableRate ?? l.taxRate ?? 0,
      })),
    )) {
      docTotals.set(k, v);
    }
  }

  const rawEntries: Omit<PartyLedgerEntry, "runningBalance">[] = [];
  const docJournalIds = new Set(
    postedDocs.map((d) => d.journalId).filter((id): id is string => Boolean(id)),
  );
  const docNumbers = new Set(postedDocs.map((d) => d.number));
  const docIdSet = new Set(docIds);

  for (const d of postedDocs) {
    const amt = docTotals.get(d.id) ?? 0;
    const isReturn = d.type === "RETURN";
    rawEntries.push({
      date: d.date,
      number: d.number,
      type: `SALES ${d.type}`,
      narration: d.remarks || `${d.type} #${d.number}`,
      debit: isReturn ? 0 : amt,
      credit: isReturn ? amt : 0,
      href: `/sales/${d.id}`,
    });
  }

  // Include posted receipt/journal entries on customer's control account referencing this customer/docs
  if (customer.accountId) {
    const custNameLower = customer.name.toLowerCase();
    const accJournals = await db
      .select({
        journalId: journals.id,
        number: journals.number,
        type: journals.type,
        date: journals.date,
        narration: journals.narration,
        referenceDoc: journals.referenceDoc,
        referenceDocId: journals.referenceDocId,
        entryType: journalEntries.entryType,
        amount: journalEntries.amount,
      })
      .from(journalEntries)
      .innerJoin(journals, eq(journalEntries.journalId, journals.id))
      .where(
        and(
          eq(journals.organizationId, organizationId),
          eq(journals.status, "POSTED"),
          eq(journalEntries.accountId, customer.accountId),
        ),
      )
      .orderBy(asc(journals.date), asc(journals.createdAt));

    for (const j of accJournals) {
      if (docJournalIds.has(j.journalId)) continue;
      const matchesRefId = Boolean(j.referenceDocId && docIdSet.has(j.referenceDocId));
      const matchesRefNum = Boolean(j.referenceDoc && docNumbers.has(j.referenceDoc));
      const matchesName = j.narration.toLowerCase().includes(custNameLower);
      if (matchesRefId || matchesRefNum || matchesName) {
        rawEntries.push({
          date: j.date,
          number: j.number,
          type: j.type,
          narration: j.narration,
          debit: j.entryType === "DEBIT" ? j.amount : 0,
          credit: j.entryType === "CREDIT" ? j.amount : 0,
          href: `/accounting/journals/${j.journalId}`,
        });
      }
    }
  }

  rawEntries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let running = 0;
  let totalDebit = 0;
  let totalCredit = 0;
  const entries: PartyLedgerEntry[] = rawEntries.map((e) => {
    totalDebit += e.debit;
    totalCredit += e.credit;
    running += e.debit - e.credit;
    return { ...e, runningBalance: running };
  });

  return {
    totalDebit,
    totalCredit,
    balance: totalDebit - totalCredit,
    linkedAccountName,
    linkedAccountCode,
    linkedAccountBalance,
    isDedicatedAccount,
    entries,
  };
}

export async function getVendorLedger(
  organizationId: string,
  vendorId: string,
): Promise<PartyLedgerSummary> {
  const [vendor] = await db
    .select()
    .from(vendors)
    .where(and(eq(vendors.id, vendorId), eq(vendors.organizationId, organizationId)))
    .limit(1);

  if (!vendor) {
    return {
      totalDebit: 0,
      totalCredit: 0,
      balance: 0,
      linkedAccountName: null,
      linkedAccountCode: null,
      linkedAccountBalance: 0,
      isDedicatedAccount: false,
      entries: [],
    };
  }

  let linkedAccountName: string | null = null;
  let linkedAccountCode: string | null = null;
  let linkedAccountBalance = 0;
  let isDedicatedAccount = false;

  if (vendor.accountId) {
    const [acc] = await db
      .select()
      .from(accounts)
      .where(eq(accounts.id, vendor.accountId))
      .limit(1);
    if (acc) {
      linkedAccountName = acc.name;
      linkedAccountCode = acc.code;

      const [otherCust, otherVend] = await Promise.all([
        db
          .select({ id: customers.id })
          .from(customers)
          .where(
            and(
              eq(customers.organizationId, organizationId),
              eq(customers.accountId, acc.id),
            ),
          )
          .limit(1),
        db
          .select({ id: vendors.id })
          .from(vendors)
          .where(
            and(
              eq(vendors.organizationId, organizationId),
              eq(vendors.accountId, acc.id),
              ne(vendors.id, vendor.id),
            ),
          )
          .limit(1),
      ]);
      isDedicatedAccount = otherCust.length === 0 && otherVend.length === 0;

      const accLines = await db
        .select({
          journalId: journals.id,
          journalNumber: journals.number,
          journalType: journals.type,
          date: journals.date,
          narration: journals.narration,
          entryType: journalEntries.entryType,
          amount: journalEntries.amount,
        })
        .from(journalEntries)
        .innerJoin(journals, eq(journalEntries.journalId, journals.id))
        .where(
          and(
            eq(journals.organizationId, organizationId),
            eq(journals.status, "POSTED"),
            eq(journalEntries.accountId, acc.id),
          ),
        )
        .orderBy(asc(journals.date), asc(journals.createdAt));

      for (const l of accLines) {
        linkedAccountBalance += l.entryType === "CREDIT" ? l.amount : -l.amount;
      }

      if (isDedicatedAccount) {
        let running = 0;
        let totalDebit = 0;
        let totalCredit = 0;
        const entries: PartyLedgerEntry[] = accLines.map((l) => {
          const debit = l.entryType === "DEBIT" ? l.amount : 0;
          const credit = l.entryType === "CREDIT" ? l.amount : 0;
          totalDebit += debit;
          totalCredit += credit;
          running += credit - debit;
          return {
            date: l.date,
            number: l.journalNumber,
            type: l.journalType,
            narration: l.narration,
            debit,
            credit,
            runningBalance: running,
            href: `/accounting/journals/${l.journalId}`,
          };
        });

        return {
          totalDebit,
          totalCredit,
          balance: totalCredit - totalDebit,
          linkedAccountName,
          linkedAccountCode,
          linkedAccountBalance,
          isDedicatedAccount,
          entries,
        };
      }
    }
  }

  const postedDocs = await db
    .select()
    .from(purchaseDocs)
    .where(
      and(
        eq(purchaseDocs.organizationId, organizationId),
        eq(purchaseDocs.vendorId, vendorId),
        eq(purchaseDocs.status, "POSTED"),
      ),
    )
    .orderBy(asc(purchaseDocs.date), asc(purchaseDocs.createdAt));

  const docIds = postedDocs.map((d) => d.id);
  const docTotals = new Map<string, number>();

  if (docIds.length > 0) {
    const rawLines = await db
      .select({
        docId: purchaseDocLineItems.purchaseDocId,
        price: purchaseDocLineItems.price,
        quantity: purchaseDocLineItems.quantity,
        discountAmount: purchaseDocLineItems.discountAmount,
        taxTableRate: taxes.rateBps,
      })
      .from(purchaseDocLineItems)
      .leftJoin(taxes, eq(purchaseDocLineItems.taxId, taxes.id))
      .where(inArray(purchaseDocLineItems.purchaseDocId, docIds));

    for (const [k, v] of computeDocTotals(
      rawLines.map((l) => ({
        docId: l.docId,
        price: l.price,
        quantity: l.quantity,
        discountAmount: l.discountAmount,
        taxRateBps: l.taxTableRate ?? 0,
      })),
    )) {
      docTotals.set(k, v);
    }
  }

  const rawEntries: Omit<PartyLedgerEntry, "runningBalance">[] = [];
  const docJournalIds = new Set(
    postedDocs.map((d) => d.journalId).filter((id): id is string => Boolean(id)),
  );
  const docNumbers = new Set(postedDocs.map((d) => d.number));
  const docIdSet = new Set(docIds);

  for (const d of postedDocs) {
    const amt = docTotals.get(d.id) ?? 0;
    const isReturn = d.type === "RETURN";
    rawEntries.push({
      date: d.date,
      number: d.number,
      type: `PURCHASE ${d.type}`,
      narration: d.remarks || `${d.type} #${d.number}`,
      debit: isReturn ? amt : 0,
      credit: isReturn ? 0 : amt,
      href: `/purchase/${d.id}`,
    });
  }

  if (vendor.accountId) {
    const vendNameLower = vendor.name.toLowerCase();
    const accJournals = await db
      .select({
        journalId: journals.id,
        number: journals.number,
        type: journals.type,
        date: journals.date,
        narration: journals.narration,
        referenceDoc: journals.referenceDoc,
        referenceDocId: journals.referenceDocId,
        entryType: journalEntries.entryType,
        amount: journalEntries.amount,
      })
      .from(journalEntries)
      .innerJoin(journals, eq(journalEntries.journalId, journals.id))
      .where(
        and(
          eq(journals.organizationId, organizationId),
          eq(journals.status, "POSTED"),
          eq(journalEntries.accountId, vendor.accountId),
        ),
      )
      .orderBy(asc(journals.date), asc(journals.createdAt));

    for (const j of accJournals) {
      if (docJournalIds.has(j.journalId)) continue;
      const matchesRefId = Boolean(j.referenceDocId && docIdSet.has(j.referenceDocId));
      const matchesRefNum = Boolean(j.referenceDoc && docNumbers.has(j.referenceDoc));
      const matchesName = j.narration.toLowerCase().includes(vendNameLower);
      if (matchesRefId || matchesRefNum || matchesName) {
        rawEntries.push({
          date: j.date,
          number: j.number,
          type: j.type,
          narration: j.narration,
          debit: j.entryType === "DEBIT" ? j.amount : 0,
          credit: j.entryType === "CREDIT" ? j.amount : 0,
          href: `/accounting/journals/${j.journalId}`,
        });
      }
    }
  }

  rawEntries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let running = 0;
  let totalDebit = 0;
  let totalCredit = 0;
  const entries: PartyLedgerEntry[] = rawEntries.map((e) => {
    totalDebit += e.debit;
    totalCredit += e.credit;
    running += e.credit - e.debit;
    return { ...e, runningBalance: running };
  });

  return {
    totalDebit,
    totalCredit,
    balance: totalCredit - totalDebit,
    linkedAccountName,
    linkedAccountCode,
    linkedAccountBalance,
    isDedicatedAccount,
    entries,
  };
}
