import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { employees, departments } from "$lib/server/db/schemas/human-resources";
import {
  employmentStatuses,
  employmentTypes,
  type EmploymentStatus,
  type EmploymentType,
} from "$lib/enums/human-resources";
import { salutations, type Salutation } from "$lib/enums/shared";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [employee] = await db
    .select()
    .from(employees)
    .where(and(eq(employees.id, params.id), eq(employees.organizationId, orgId)))
    .limit(1);

  if (!employee) {
    throw error(404, "Employee not found.");
  }

  const deptList = await db
    .select({ id: departments.id, name: departments.name })
    .from(departments)
    .where(eq(departments.organizationId, orgId))
    .orderBy(asc(departments.name));

  return {
    employee,
    departments: deptList,
    employmentStatuses,
    employmentTypes,
    salutations,
  };
};

export const actions: Actions = {
  update: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "Unauthorized" });

    const formData = await request.formData();
    const salutation = String(formData.get("salutation") || "Mr.") as Salutation;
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
    const status = String(formData.get("status") || "ACTIVE") as EmploymentStatus;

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
      await db
        .update(employees)
        .set({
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
          status,
          panNumber,
          uanNumber,
          esicNumber,
          bankAccountName,
          bankAccountNumber,
          bankIfscCode,
        })
        .where(
          and(
            eq(employees.id, params.id),
            eq(employees.organizationId, locals.org.id),
          ),
        );

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update employee.";
      return fail(400, { error: message });
    }
  },
};
