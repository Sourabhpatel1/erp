import { fail, redirect } from "@sveltejs/kit";
import { eq, and } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { employees, employeeSalaryAssignments } from "$lib/server/db/schemas/human-resources";
import { createPayrollRun } from "$lib/server/hr/payroll-service";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const eligibleEmployees = await db
    .select({
      id: employees.id,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      baseAmount: employeeSalaryAssignments.baseAmount,
    })
    .from(employees)
    .innerJoin(
      employeeSalaryAssignments,
      and(
        eq(employeeSalaryAssignments.employeeId, employees.id),
        eq(employeeSalaryAssignments.isActive, true),
      ),
    )
    .where(
      and(
        eq(employees.organizationId, orgId),
        eq(employees.status, "ACTIVE"),
      ),
    );

  const totalCommittedGross = eligibleEmployees.reduce(
    (sum, e) => sum + (e.baseAmount || 0),
    0,
  );

  return {
    eligibleEmployees,
    totalCommittedGross,
  };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const periodStartDateStr = String(formData.get("periodStartDate") || "");
    const periodEndDateStr = String(formData.get("periodEndDate") || "");
    const postingDateStr = String(formData.get("postingDate") || "");
    const notes = String(formData.get("notes") || "").trim() || null;

    if (!periodStartDateStr || !periodEndDateStr || !postingDateStr) {
      return fail(400, { error: "Please provide period start, period end, and posting dates." });
    }

    let createdRunId: string;
    try {
      const { run } = await createPayrollRun({
        organizationId: locals.org.id,
        periodStartDate: new Date(periodStartDateStr),
        periodEndDate: new Date(periodEndDateStr),
        postingDate: new Date(postingDateStr),
        notes,
      });

      createdRunId = run.id;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to process payroll run.";
      return fail(400, { error: message });
    }

    throw redirect(303, `/hr/payroll/${createdRunId}`);
  },
};
