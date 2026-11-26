import { error, redirect } from "@sveltejs/kit";
import { eq, and } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { journals, journalEntries, accounts } from "$lib/server/db/schemas/accounting";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const [journal] = await db
    .select()
    .from(journals)
    .where(and(eq(journals.id, params.id), eq(journals.organizationId, locals.org.id)))
    .limit(1);

  if (!journal) {
    throw error(404, "Journal voucher not found.");
  }

  const lines = await db
    .select({
      id: journalEntries.id,
      accountId: journalEntries.accountId,
      accountName: accounts.name,
      accountCode: accounts.code,
      accountType: accounts.type,
      entryType: journalEntries.entryType,
      amount: journalEntries.amount,
      remarks: journalEntries.remarks,
    })
    .from(journalEntries)
    .innerJoin(accounts, eq(journalEntries.accountId, accounts.id))
    .where(eq(journalEntries.journalId, journal.id));

  const orgAddrs = await db
    .select()
    .from(organizationAddresses)
    .where(eq(organizationAddresses.organizationId, locals.org.id));

  const defaultAddr = orgAddrs.find((a) => a.isDefault) ?? orgAddrs[0];

  return {
    journal,
    lines,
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
