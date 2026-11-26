import { redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { organizationAddresses } from "$lib/server/db/schemas/organizations";
import { generateCashFlowStatement } from "$lib/server/accounting/cash-flow";

export const load: PageServerLoad = async ({ url, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), 0, 1);
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");

  const fromDate = fromParam ? new Date(fromParam) : defaultFrom;
  const toDate = toParam ? new Date(toParam) : now;

  const [report, orgAddrs] = await Promise.all([
    generateCashFlowStatement(locals.org.id, fromDate, toDate),
    db
      .select()
      .from(organizationAddresses)
      .where(eq(organizationAddresses.organizationId, locals.org.id)),
  ]);

  const defaultAddr = orgAddrs.find((a) => a.isDefault) ?? orgAddrs[0];

  return {
    ...report,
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
