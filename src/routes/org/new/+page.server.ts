import { fail, redirect } from "@sveltejs/kit";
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
import { switchSessionOrganization } from "$lib/server/auth/session";
import { seedOrganizationTemplates } from "$lib/server/seed/organization-seed";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) {
    throw redirect(303, "/auth/login");
  }
  return {
    organizationTypes,
    indiaStates,
    salutations,
  };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    if (!locals.user || !locals.session) {
      throw redirect(303, "/auth/login");
    }

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const type = String(formData.get("type") || "") as (typeof organizationTypes)[number];
    const registrationId = String(formData.get("registrationId") || "").trim() || null;
    const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
    const contactNumber = String(formData.get("contactNumber") || "").trim() || null;
    const websiteUrl = String(formData.get("websiteUrl") || "").trim() || null;

    const fyStartMonth = parseInt(String(formData.get("fyStartMonth") || "4"), 10);
    const fyEndMonth = parseInt(String(formData.get("fyEndMonth") || "3"), 10);

    const hasGst = formData.get("hasGst") === "on";
    const gstin = hasGst ? String(formData.get("gstin") || "").trim().toUpperCase() : null;
    const seedTemplates = formData.get("seedTemplates") === "on";

    if (!name || name.length < 2) {
      return fail(400, { error: "Organization name is required." });
    }

    if (!organizationTypes.includes(type)) {
      return fail(400, { error: "Please select a valid organization type." });
    }

    if (hasGst && (!gstin || gstin.length !== 15)) {
      return fail(400, { error: "A valid 15-character GSTIN is required when GST registration is enabled." });
    }

    try {
      const [newOrg] = await db
        .insert(organizations)
        .values({
          name,
          type,
          registrationId,
          emailAddress,
          contactNumber,
          websiteUrl,
          fyStartDate: 1,
          fyStartMonth,
          fyEndDate: 31,
          fyEndMonth,
          gstRegistration: hasGst,
          gstin: hasGst ? gstin : null,
        })
        .returning();

      // Add user as OWNER / Org Admin
      await db.insert(organizationMembers).values({
        organizationId: newOrg.id,
        userId: locals.user.id,
        baseRole: "OWNER",
        isOrgAdmin: true,
        isActive: true,
      });

      // Optional initial address
      const addressLine = String(formData.get("address") || "").trim();
      const state = String(formData.get("state") || "") as StateName;
      const district = String(formData.get("district") || "") as DistrictName;
      const city = String(formData.get("city") || "").trim();
      const postalCode = String(formData.get("postalCode") || "").trim();
      const addressTitle = String(formData.get("addressTitle") || "").trim() || "Headquarters";

      if (addressLine && state && district && city && postalCode) {
        await db.insert(organizationAddresses).values({
          organizationId: newOrg.id,
          title: addressTitle,
          address: addressLine,
          state,
          district,
          city,
          postalCode,
          emailAddress,
          contactNumber,
        });
      }

      // Optional initial contact person
      const contactName = String(formData.get("contactName") || "").trim();
      const contactSalutation = String(formData.get("contactSalutation") || "Mr.") as Salutation;
      const contactDesignation = String(formData.get("contactDesignation") || "").trim();
      const contactEmail = String(formData.get("contactEmail") || "").trim();
      const contactPhone = String(formData.get("contactPhone") || "").trim();

      if (contactName && contactDesignation && contactEmail && contactPhone) {
        await db.insert(organizationContacts).values({
          organizationId: newOrg.id,
          salutation: contactSalutation,
          name: contactName,
          designation: contactDesignation,
          emailAddress: contactEmail,
          contactNumber: contactPhone,
        });
      }

      // Switch active organization on current session
      await switchSessionOrganization(locals.session.id, newOrg.id);

      // Optional seed
      if (seedTemplates) {
        await seedOrganizationTemplates(newOrg.id);
      }

      throw redirect(303, "/");
    } catch (err: unknown) {
      // Check for SvelteKit redirect
      if (err && typeof err === "object" && "status" in err && "location" in err) {
        throw err;
      }
      const message = err instanceof Error ? err.message : "Failed to create organization.";
      return fail(500, { error: message });
    }
  },
};
