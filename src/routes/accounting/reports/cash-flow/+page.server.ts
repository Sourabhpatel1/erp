import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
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

  return await generateCashFlowStatement(locals.org.id, fromDate, toDate);
};
