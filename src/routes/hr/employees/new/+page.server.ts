import { fail, redirect } from "@sveltejs/kit";
import { eq, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { departments } from "$lib/server/db/schemas/human-resources";
import { accounts } from "$lib/server/db/schemas/accounting";
import { createEmployee } from "$lib/server/hr/payroll-service";
import type { EmploymentType } from "$lib/enums/human-resources";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [deptList, liabilityAccounts] = await Promise.all([
    db
      .select({ id: departments.id, name: departments.name })
      .from(departments)
      .where(eq(departments.organizationId, orgId))
      .orderBy(asc(departments.name)),

    db
      .select({ id: accounts.id, name: accounts.name })
      .from(accounts)
      .where(
        eq(accounts.organizationId, orgId),
      )
      .orderBy(asc(accounts.name)),
  ]);

  return {
    departments: deptList,
    accounts: liabilityAccounts,
  };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const employeeCode = String(formData.get("employeeCode") || "").trim() || undefined;
    const salutation = String(formData.get("salutation") || "Mr.") as any;
    const firstName = String(formData.get("firstName") || "").trim();
    const middleName = String(formData.get("middleName") || "").trim() || null;
    const lastName = String(formData.get("lastName") || "").trim();
    const designation = String(formData.get("designation") || "").trim() || null;
    const departmentId = String(formData.get("departmentId") || "").trim() || null;
    const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
    const contactNumber = String(formData.get("contactNumber") || "").trim() || null;
    const dateOfJoiningStr = String(formData.get("dateOfJoining") || "");
    const dateOfBirthStr = String(formData.get("dateOfBirth") || "").trim();
    const employmentType = String(formData.get("employmentType") || "FULL_TIME") as EmploymentType;

    // Statutory and banking details
    const panNumber = String(formData.get("panNumber") || "").trim().toUpperCase() || null;
    const uanNumber = String(formData.get("uanNumber") || "").trim() || null;
    const esicNumber = String(formData.get("esicNumber") || "").trim() || null;
    const bankAccountName = String(formData.get("bankAccountName") || "").trim() || null;
    const bankAccountNumber = String(formData.get("bankAccountNumber") || "").trim() || null;
    const bankIfscCode = String(formData.get("bankIfscCode") || "").trim().toUpperCase() || null;

    if (!firstName || !lastName || !dateOfJoiningStr) {
      return fail(400, { error: "First name, last name, and date of joining are required." });
    }

    try {
      await createEmployee({
        organizationId: locals.org.id,
        employeeCode,
        salutation,
        firstName,
        middleName,
        lastName,
        designation,
        departmentId,
        emailAddress,
        contactNumber,
        dateOfJoining: new Date(dateOfJoiningStr),
        dateOfBirth: dateOfBirthStr ? new Date(dateOfBirthStr) : null,
        employmentType,
        panNumber,
        uanNumber,
        esicNumber,
        bankAccountName,
        bankAccountNumber,
        bankIfscCode,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to onboard employee.";
      return fail(400, { error: message });
    }

    throw redirect(303, "/hr");
  },
};
