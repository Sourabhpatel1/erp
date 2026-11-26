import { fail, redirect } from "@sveltejs/kit";
import { eq, and, sql, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  organizations,
  organizationAddresses,
  organizationContacts,
  type OrganizationAddress,
  type OrganizationContact,
} from "$lib/server/db/schemas/organizations";
import { organizationMembers } from "$lib/server/db/schemas/authentication";
import { salutations, type Salutation } from "$lib/enums/shared";
import { indiaStates, type StateName, type DistrictName } from "$lib/validation-schemas/states";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) {
    throw redirect(303, "/auth/login");
  }

  const allOrgAddresses = await db.select().from(organizationAddresses);
  const allOrgContacts = await db.select().from(organizationContacts);

  let orgList: {
    id: string;
    name: string;
    type: string;
    registrationId: string | null;
    gstRegistration: boolean;
    gstin: string | null;
    emailAddress: string | null;
    contactNumber: string | null;
    createdAt: Date;
    memberCount: number;
    addresses: OrganizationAddress[];
    contacts: OrganizationContact[];
  }[] = [];

  if (locals.isSystemAdmin) {
    // System admin can see and switch to all organizations
    const rows = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        type: organizations.type,
        registrationId: organizations.registrationId,
        gstRegistration: organizations.gstRegistration,
        gstin: organizations.gstin,
        emailAddress: organizations.emailAddress,
        contactNumber: organizations.contactNumber,
        createdAt: organizations.createdAt,
      })
      .from(organizations)
      .orderBy(asc(organizations.name));

    // Get member counts
    const memberCounts = await db
      .select({
        organizationId: organizationMembers.organizationId,
        count: sql<number>`count(*)`,
      })
      .from(organizationMembers)
      .groupBy(organizationMembers.organizationId);

    const countMap = new Map(memberCounts.map((m) => [m.organizationId, Number(m.count) || 0]));

    orgList = rows.map((r) => ({
      ...r,
      memberCount: countMap.get(r.id) || 0,
      addresses: allOrgAddresses.filter((a) => a.organizationId === r.id),
      contacts: allOrgContacts.filter((c) => c.organizationId === r.id),
    }));
  } else {
    // Normal users see organizations where they are an active member
    const rows = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        type: organizations.type,
        registrationId: organizations.registrationId,
        gstRegistration: organizations.gstRegistration,
        gstin: organizations.gstin,
        emailAddress: organizations.emailAddress,
        contactNumber: organizations.contactNumber,
        createdAt: organizations.createdAt,
      })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
      .where(
        and(
          eq(organizationMembers.userId, locals.user.id),
          eq(organizationMembers.isActive, true),
        ),
      )
      .orderBy(asc(organizations.name));

    orgList = rows.map((r) => ({
      ...r,
      memberCount: 1,
      addresses: allOrgAddresses.filter((a) => a.organizationId === r.id),
      contacts: allOrgContacts.filter((c) => c.organizationId === r.id),
    }));
  }

  return {
    organizations: orgList,
    activeOrgId: locals.org?.id || null,
    indiaStates,
    salutations,
  };
};

export const actions: Actions = {
  addAddress: async ({ request, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });
    const formData = await request.formData();
    const organizationId = String(formData.get("organizationId") || "");
    const title = String(formData.get("title") || "").trim() || "Headquarters";
    const address = String(formData.get("address") || "").trim();
    const state = String(formData.get("state") || "") as StateName;
    const district = String(formData.get("district") || "") as DistrictName;
    const city = String(formData.get("city") || "").trim();
    const postalCode = String(formData.get("postalCode") || "").trim();
    const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
    const contactNumber = String(formData.get("contactNumber") || "").trim() || null;

    if (!organizationId || !address || !state || !district || !city || !postalCode) {
      return fail(400, { error: "Please fill in all required address fields." });
    }

    if (!locals.isSystemAdmin) {
      const [membership] = await db
        .select()
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.userId, locals.user.id),
            eq(organizationMembers.isActive, true),
          ),
        );
      if (!membership) {
        return fail(403, { error: "You are not authorized to manage this organization." });
      }
    }

    try {
      await db.insert(organizationAddresses).values({
        organizationId,
        title,
        address,
        state,
        district,
        city,
        postalCode,
        emailAddress,
        contactNumber,
      });
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add address.";
      return fail(500, { error: message });
    }
  },

  deleteAddress: async ({ request, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    const organizationId = String(formData.get("organizationId") || "");

    if (!locals.isSystemAdmin) {
      const [membership] = await db
        .select()
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.userId, locals.user.id),
            eq(organizationMembers.isActive, true),
          ),
        );
      if (!membership) {
        return fail(403, { error: "Unauthorized." });
      }
    }

    await db
      .delete(organizationAddresses)
      .where(and(eq(organizationAddresses.id, id), eq(organizationAddresses.organizationId, organizationId)));
    return { success: true };
  },

  addContact: async ({ request, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });
    const formData = await request.formData();
    const organizationId = String(formData.get("organizationId") || "");
    const salutation = String(formData.get("salutation") || "Mr.") as Salutation;
    const name = String(formData.get("name") || "").trim();
    const designation = String(formData.get("designation") || "").trim();
    const emailAddress = String(formData.get("emailAddress") || "").trim();
    const contactNumber = String(formData.get("contactNumber") || "").trim();
    const comments = String(formData.get("comments") || "").trim() || null;

    if (!organizationId || !name || !designation || !emailAddress || !contactNumber) {
      return fail(400, { error: "Please fill in all required contact person fields." });
    }

    if (!locals.isSystemAdmin) {
      const [membership] = await db
        .select()
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.userId, locals.user.id),
            eq(organizationMembers.isActive, true),
          ),
        );
      if (!membership) {
        return fail(403, { error: "You are not authorized to manage this organization." });
      }
    }

    try {
      await db.insert(organizationContacts).values({
        organizationId,
        salutation,
        name,
        designation,
        emailAddress,
        contactNumber,
        comments,
      });
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add contact person.";
      return fail(500, { error: message });
    }
  },

  deleteContact: async ({ request, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    const organizationId = String(formData.get("organizationId") || "");

    if (!locals.isSystemAdmin) {
      const [membership] = await db
        .select()
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.userId, locals.user.id),
            eq(organizationMembers.isActive, true),
          ),
        );
      if (!membership) {
        return fail(403, { error: "Unauthorized." });
      }
    }

    await db
      .delete(organizationContacts)
      .where(and(eq(organizationContacts.id, id), eq(organizationContacts.organizationId, organizationId)));
    return { success: true };
  },
};
