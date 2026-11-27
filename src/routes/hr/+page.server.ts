import { fail, redirect } from "@sveltejs/kit";
import { eq, desc, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  departments,
  employees,
  salaryStructures,
  employeeSalaryAssignments,
  payrollRuns,
} from "$lib/server/db/schemas/human-resources";
import { accounts, journals } from "$lib/server/db/schemas/accounting";
import {
  createSalaryStructure,
  assignSalaryStructure,
} from "$lib/server/hr/payroll-service";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [
    employeeList,
    runsList,
    structuresList,
    departmentsList,
    orgAccounts,
  ] = await Promise.all([
    db
      .select({
        id: employees.id,
        employeeCode: employees.employeeCode,
        firstName: employees.firstName,
        lastName: employees.lastName,
        designation: employees.designation,
        emailAddress: employees.emailAddress,
        contactNumber: employees.contactNumber,
        dateOfJoining: employees.dateOfJoining,
        status: employees.status,
        departmentName: departments.name,
        salaryBaseAmount: employeeSalaryAssignments.baseAmount,
        salaryStructureName: salaryStructures.name,
      })
      .from(employees)
      .leftJoin(departments, eq(employees.departmentId, departments.id))
      .leftJoin(
        employeeSalaryAssignments,
        and(
          eq(employeeSalaryAssignments.employeeId, employees.id),
          eq(employeeSalaryAssignments.isActive, true),
        ),
      )
      .leftJoin(
        salaryStructures,
        eq(employeeSalaryAssignments.salaryStructureId, salaryStructures.id),
      )
      .where(eq(employees.organizationId, orgId))
      .orderBy(asc(employees.employeeCode)),

    db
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
        journalId: payrollRuns.journalId,
        journalNumber: journals.number,
      })
      .from(payrollRuns)
      .leftJoin(journals, eq(payrollRuns.journalId, journals.id))
      .where(eq(payrollRuns.organizationId, orgId))
      .orderBy(desc(payrollRuns.periodEndDate)),

    db
      .select({
        id: salaryStructures.id,
        name: salaryStructures.name,
        code: salaryStructures.code,
        payFrequency: salaryStructures.payFrequency,
        description: salaryStructures.description,
      })
      .from(salaryStructures)
      .where(eq(salaryStructures.organizationId, orgId))
      .orderBy(asc(salaryStructures.name)),

    db
      .select({
        id: departments.id,
        name: departments.name,
        code: departments.code,
        description: departments.description,
      })
      .from(departments)
      .where(eq(departments.organizationId, orgId))
      .orderBy(asc(departments.name)),

    db
      .select({
        id: accounts.id,
        name: accounts.name,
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
    employees: employeeList,
    payrollRuns: runsList,
    structures: structuresList,
    departments: departmentsList,
    accounts: orgAccounts,
  };
};

export const actions: Actions = {
  createDepartment: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const description = String(formData.get("description") || "").trim() || null;

    if (!name) return fail(400, { error: "Department name is required." });

    try {
      await db.insert(departments).values({
        organizationId: locals.org.id,
        name,
        code,
        description,
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create department.";
      return fail(400, { error: message });
    }
  },

  createStructure: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const description = String(formData.get("description") || "").trim() || null;
    const expenseAccountId = String(formData.get("expenseAccountId") || "");

    if (!name || !expenseAccountId) {
      return fail(400, { error: "Structure name and expense ledger account are required." });
    }

    try {
      // Create standard Indian salary structure with Basic, HRA, and Special Allowance
      await createSalaryStructure({
        organizationId: locals.org.id,
        name,
        code,
        description,
        components: [
          {
            name: "Basic Pay",
            accountId: expenseAccountId,
            componentType: "EARNING",
            calculationType: "PERCENT_OF_GROSS",
            value: 5000, // 50%
            sortOrder: 1,
          },
          {
            name: "House Rent Allowance (HRA)",
            accountId: expenseAccountId,
            componentType: "EARNING",
            calculationType: "PERCENT_OF_BASIC",
            value: 4000, // 40% of Basic
            sortOrder: 2,
          },
          {
            name: "Special Allowance",
            accountId: expenseAccountId,
            componentType: "EARNING",
            calculationType: "PERCENT_OF_GROSS",
            value: 3000, // 30%
            sortOrder: 3,
          },
        ],
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create salary structure.";
      return fail(400, { error: message });
    }
  },

  assignSalary: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const employeeId = String(formData.get("employeeId") || "");
    const salaryStructureId = String(formData.get("salaryStructureId") || "");
    const monthlyCtcRs = parseFloat(String(formData.get("monthlyCtc") || "0"));

    if (!employeeId || !salaryStructureId || isNaN(monthlyCtcRs) || monthlyCtcRs <= 0) {
      return fail(400, { error: "Please select employee, structure, and enter valid monthly CTC." });
    }

    try {
      await assignSalaryStructure({
        organizationId: locals.org.id,
        employeeId,
        salaryStructureId,
        baseAmount: Math.round(monthlyCtcRs * 100),
        effectiveFrom: new Date(),
      });

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to assign salary.";
      return fail(400, { error: message });
    }
  },

  updateDepartment: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });
    const formData = await request.formData();
    const id = String(formData.get("id") || "").trim();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const description = String(formData.get("description") || "").trim() || null;

    if (!id) return fail(400, { error: "Department ID is required." });
    if (!name) return fail(400, { error: "Department name is required." });

    try {
      await db
        .update(departments)
        .set({ name, code, description })
        .where(and(eq(departments.id, id), eq(departments.organizationId, locals.org.id)));
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update department.";
      return fail(400, { error: message });
    }
  },

  updateStructure: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });
    const formData = await request.formData();
    const id = String(formData.get("id") || "").trim();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim() || null;
    const description = String(formData.get("description") || "").trim() || null;

    if (!id) return fail(400, { error: "Salary structure ID is required." });
    if (!name) return fail(400, { error: "Structure name is required." });

    try {
      await db
        .update(salaryStructures)
        .set({ name, code, description })
        .where(
          and(
            eq(salaryStructures.id, id),
            eq(salaryStructures.organizationId, locals.org.id),
          ),
        );
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update salary structure.";
      return fail(400, { error: message });
    }
  },
};
