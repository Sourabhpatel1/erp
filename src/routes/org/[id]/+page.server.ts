import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  organizations,
  organizationAddresses,
  organizationContacts,
} from "$lib/server/db/schemas/organizations";
import { organizationMembers } from "$lib/server/db/schemas/authentication";
import { organizationTypes } from "$lib/enums/organizations";
import { salutations, type Salutation } from "$lib/enums/shared";
import { indiaStates, type StateName, type DistrictName } from "$lib/validation-schemas/states";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.user) {
    throw redirect(303, "/auth/login");
  }

  // Authorization: System admin or active member of this organization
  if (!locals.isSystemAdmin) {
    const [membership] = await db
      .select()
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, params.id),
          eq(organizationMembers.userId, locals.user.id),
          eq(organizationMembers.isActive, true),
        ),
      );

    if (!membership) {
      throw error(403, "You do not have permission to view or manage this organization.");
    }
  }

  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, params.id));

  if (!org) {
    throw error(404, "Organization not found.");
  }

  const [addresses, contacts] = await Promise.all([
    db
      .select()
      .from(organizationAddresses)
      .where(eq(organizationAddresses.organizationId, org.id))
      .orderBy(asc(organizationAddresses.title)),

    db
      .select()
      .from(organizationContacts)
      .where(eq(organizationContacts.organizationId, org.id))
      .orderBy(asc(organizationContacts.name)),
  ]);

  return {
    organization: org,
    addresses,
    contacts,
    organizationTypes,
    salutations,
    indiaStates,
    isActiveOrg: locals.org?.id === org.id,
  };
};

export const actions: Actions = {
  updateOrganization: async ({ request, params, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });

    if (!locals.isSystemAdmin) {
      const [membership] = await db
        .select()
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, params.id),
            eq(organizationMembers.userId, locals.user.id),
            eq(organizationMembers.isActive, true),
          ),
        );
      if (!membership || !membership.isOrgAdmin) {
        return fail(403, { error: "Only organization administrators can update details." });
      }
    }

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const type = String(formData.get("type") || "") as (typeof organizationTypes)[number];
    const registrationId = String(formData.get("registrationId") || "").trim() || null;
    const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
    const contactNumber = String(formData.get("contactNumber") || "").trim() || null;
    const websiteUrl = String(formData.get("websiteUrl") || "").trim() || null;
    const hasGst = formData.get("hasGst") === "on";
    const gstin = hasGst ? String(formData.get("gstin") || "").trim().toUpperCase() : null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Organization legal name is required." });
    }

    if (hasGst && (!gstin || gstin.length !== 15)) {
      return fail(400, { error: "A valid 15-character GSTIN is required when GST registration is active." });
    }

    try {
      await db
        .update(organizations)
        .set({
          name,
          type,
          registrationId,
          emailAddress,
          contactNumber,
          websiteUrl,
          gstRegistration: hasGst,
          gstin,
          updatedAt: new Date(),
        })
        .where(eq(organizations.id, params.id));

      return { success: true, message: "Organization details updated successfully." };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update organization.";
      return fail(500, { error: message });
    }
  },

  addAddress: async ({ request, params, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });

    const formData = await request.formData();
    const title = String(formData.get("title") || "").trim() || "Headquarters";
    const address = String(formData.get("address") || "").trim();
    const state = String(formData.get("state") || "") as StateName;
    const district = String(formData.get("district") || "") as DistrictName;
    const city = String(formData.get("city") || "").trim();
    const postalCode = String(formData.get("postalCode") || "").trim();
    const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
    const contactNumber = String(formData.get("contactNumber") || "").trim() || null;
    const isDefault = formData.get("isDefault") === "on";

    if (!address || !state || !district || !city || !postalCode) {
      return fail(400, { error: "Please fill in all required address fields." });
    }

    try {
      if (isDefault) {
        await db
          .update(organizationAddresses)
          .set({ isDefault: false })
          .where(eq(organizationAddresses.organizationId, params.id));
      }

      await db.insert(organizationAddresses).values({
        organizationId: params.id,
        title,
        address,
        state,
        district,
        city,
        postalCode,
        emailAddress,
        contactNumber,
        isDefault,
      });

      return { success: true, message: "Corporate address added successfully." };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add address.";
      return fail(500, { error: message });
    }
  },

  setDefaultAddress: async ({ request, params, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });
    const formData = await request.formData();
    const addressId = String(formData.get("addressId") || "");

    await db
      .update(organizationAddresses)
      .set({ isDefault: false })
      .where(eq(organizationAddresses.organizationId, params.id));

    await db
      .update(organizationAddresses)
      .set({ isDefault: true })
      .where(and(eq(organizationAddresses.id, addressId), eq(organizationAddresses.organizationId, params.id)));

    return { success: true, message: "Default corporate address updated." };
  },

  deleteAddress: async ({ request, params, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });
    const formData = await request.formData();
    const addressId = String(formData.get("addressId") || "");

    await db
      .delete(organizationAddresses)
      .where(and(eq(organizationAddresses.id, addressId), eq(organizationAddresses.organizationId, params.id)));

    return { success: true, message: "Corporate address removed." };
  },

  addContact: async ({ request, params, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });

    const formData = await request.formData();
    const salutation = String(formData.get("salutation") || "Mr.") as Salutation;
    const name = String(formData.get("name") || "").trim();
    const designation = String(formData.get("designation") || "").trim();
    const emailAddress = String(formData.get("emailAddress") || "").trim();
    const contactNumber = String(formData.get("contactNumber") || "").trim();
    const comments = String(formData.get("comments") || "").trim() || null;
    const isDefault = formData.get("isDefault") === "on";

    if (!name || !designation || !emailAddress || !contactNumber) {
      return fail(400, { error: "Please fill in all required contact person fields." });
    }

    try {
      if (isDefault) {
        await db
          .update(organizationContacts)
          .set({ isDefault: false })
          .where(eq(organizationContacts.organizationId, params.id));
      }

      await db.insert(organizationContacts).values({
        organizationId: params.id,
        salutation,
        name,
        designation,
        emailAddress,
        contactNumber,
        comments,
        isDefault,
      });

      return { success: true, message: "Contact person added successfully." };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add contact person.";
      return fail(500, { error: message });
    }
  },

  setDefaultContact: async ({ request, params, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });
    const formData = await request.formData();
    const contactId = String(formData.get("contactId") || "");

    await db
      .update(organizationContacts)
      .set({ isDefault: false })
      .where(eq(organizationContacts.organizationId, params.id));

    await db
      .update(organizationContacts)
      .set({ isDefault: true })
      .where(and(eq(organizationContacts.id, contactId), eq(organizationContacts.organizationId, params.id)));

    return { success: true, message: "Default contact person updated." };
  },

  deleteContact: async ({ request, params, locals }) => {
    if (!locals.user) return fail(401, { error: "Authentication required." });
    const formData = await request.formData();
    const contactId = String(formData.get("contactId") || "");

    await db
      .delete(organizationContacts)
      .where(and(eq(organizationContacts.id, contactId), eq(organizationContacts.organizationId, params.id)));

    return { success: true, message: "Contact person removed." };
  },
};
