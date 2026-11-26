import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  payrollRuns,
  payslips,
  employees,
  departments,
} from "$lib/server/db/schemas/human-resources";
import { journals } from "$lib/server/db/schemas/accounting";
import { postPayrollRun } from "$lib/server/hr/payroll-service";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;
  const runId = params.id;

  const [run] = await db
    .select({
      id: payrollRuns.id,
      runNumber: payrollRuns.runNumber,
      periodStartDate: payrollRuns.periodStartDate,
      periodEndDate: payrollRuns.periodEndDate,
      postingDate: payrollRuns.postingDate,
      status: payrollRuns.status,
      grossEarningsAmount: payrollRuns.grossEarningsAmount,
      totalDeductionsAmount: payrollRuns.totalDeductionsAmount,
      netPayableAmount: payrollRuns.netPayableAmount,
      employerContributionsAmount: payrollRuns.employerContributionsAmount,
      journalId: payrollRuns.journalId,
      postedAt: payrollRuns.postedAt,
      notes: payrollRuns.notes,
      journalNumber: journals.number,
    })
    .from(payrollRuns)
    .leftJoin(journals, eq(payrollRuns.journalId, journals.id))
    .where(
      and(
        eq(payrollRuns.id, runId),
        eq(payrollRuns.organizationId, orgId),
      ),
    )
    .limit(1);

  if (!run) {
    throw error(404, "Payroll run not found.");
  }

  const runPayslips = await db
    .select({
      id: payslips.id,
      status: payslips.status,
      workingDays: payslips.workingDays,
      paidDays: payslips.paidDays,
      grossEarnings: payslips.grossEarnings,
      totalDeductions: payslips.totalDeductions,
      netPay: payslips.netPay,
      employeeId: payslips.employeeId,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      designation: employees.designation,
      departmentName: departments.name,
      bankAccountNumber: employees.bankAccountNumber,
      bankIfscCode: employees.bankIfscCode,
      panNumber: employees.panNumber,
    })
    .from(payslips)
    .innerJoin(employees, eq(payslips.employeeId, employees.id))
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .where(eq(payslips.payrollRunId, run.id))
    .orderBy(asc(employees.employeeCode));

  return {
    run,
    payslips: runPayslips,
    organization: locals.org,
  };
};

export const actions: Actions = {
  postPayroll: async ({ params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    try {
      await postPayrollRun(params.id, locals.org.id);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to post payroll run.";
      return fail(400, { error: message });
    }
  },
};
