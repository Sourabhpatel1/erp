import { error, fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  customers,
  customerAddresses,
  customerContacts,
} from "$lib/server/db/schemas/parties";
import { accounts } from "$lib/server/db/schemas/accounting";
import { getCustomerLedger } from "$lib/server/accounting/party-ledger";
import { organizationTypes, type OrganizationType } from "$lib/enums/organizations";
import { salutations, type Salutation } from "$lib/enums/shared";
import { indiaStates, type StateName, type DistrictName } from "$lib/validation-schemas/states";

export const load: PageServerLoad = async ({ params, locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const [customer] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.id, params.id), eq(customers.organizationId, locals.org.id)));

  if (!customer) {
    throw error(404, "Customer not found.");
  }

  const [addresses, contacts, orgAccounts, ledger] = await Promise.all([
    db
      .select()
      .from(customerAddresses)
      .where(eq(customerAddresses.customerId, customer.id))
      .orderBy(asc(customerAddresses.title)),

    db
      .select()
      .from(customerContacts)
      .where(eq(customerContacts.customerId, customer.id))
      .orderBy(asc(customerContacts.name)),

    db
      .select({
        id: accounts.id,
        name: accounts.name,
        code: accounts.code,
        type: accounts.type,
        subType: accounts.subType,
      })
      .from(accounts)
      .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.isGroup, false)))
      .orderBy(asc(accounts.name)),

    getCustomerLedger(locals.org.id, customer.id),
  ]);

  return {
    customer,
    addresses,
    contacts,
    accounts: orgAccounts,
    ledger,
    organizationTypes,
    salutations,
    indiaStates,
  };
};

export const actions: Actions = {
  updateCustomer: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const type = String(formData.get("type") || "") as OrganizationType;
    const code = String(formData.get("code") || "").trim() || null;
    const accountId = String(formData.get("accountId") || "").trim() || undefined;
    const hasGst = formData.get("hasGst") === "on";
    const gstin = hasGst ? String(formData.get("gstin") || "").trim().toUpperCase() : null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Customer legal business name is required." });
    }

    if (hasGst && (!gstin || gstin.length !== 15)) {
      return fail(400, { error: "A valid 15-character GSTIN is required when GST registered." });
    }

    try {
      await db
        .update(customers)
        .set({
          name,
          type,
          code,
          ...(accountId ? { accountId } : {}),
          gstRegistration: hasGst,
          gstin,
          updatedAt: new Date(),
        })
        .where(and(eq(customers.id, params.id), eq(customers.organizationId, locals.org.id)));

      return { success: true, message: "Customer profile updated successfully." };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update customer.";
      return fail(500, { error: message });
    }
  },

  addAddress: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });

    const formData = await request.formData();
    const title = String(formData.get("title") || "").trim() || "Office Location";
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
        // Reset existing default flags for this customer
        await db
          .update(customerAddresses)
          .set({ isDefault: false })
          .where(eq(customerAddresses.customerId, params.id));
      }

      await db.insert(customerAddresses).values({
        customerId: params.id,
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

      return { success: true, message: "Address added successfully." };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add address.";
      return fail(500, { error: message });
    }
  },

  setDefaultAddress: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const addressId = String(formData.get("addressId") || "");

    // Clear existing defaults
    await db
      .update(customerAddresses)
      .set({ isDefault: false })
      .where(eq(customerAddresses.customerId, params.id));

    // Set target default
    await db
      .update(customerAddresses)
      .set({ isDefault: true })
      .where(and(eq(customerAddresses.id, addressId), eq(customerAddresses.customerId, params.id)));

    return { success: true, message: "Default address updated." };
  },

  deleteAddress: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const addressId = String(formData.get("addressId") || "");

    await db
      .delete(customerAddresses)
      .where(and(eq(customerAddresses.id, addressId), eq(customerAddresses.customerId, params.id)));

    return { success: true, message: "Address removed." };
  },

  addContact: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });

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
          .update(customerContacts)
          .set({ isDefault: false })
          .where(eq(customerContacts.customerId, params.id));
      }

      await db.insert(customerContacts).values({
        customerId: params.id,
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
      const message = err instanceof Error ? err.message : "Failed to add contact.";
      return fail(500, { error: message });
    }
  },

  setDefaultContact: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const contactId = String(formData.get("contactId") || "");

    await db
      .update(customerContacts)
      .set({ isDefault: false })
      .where(eq(customerContacts.customerId, params.id));

    await db
      .update(customerContacts)
      .set({ isDefault: true })
      .where(and(eq(customerContacts.id, contactId), eq(customerContacts.customerId, params.id)));

    return { success: true, message: "Default contact person updated." };
  },

  deleteContact: async ({ request, params, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const contactId = String(formData.get("contactId") || "");

    await db
      .delete(customerContacts)
      .where(and(eq(customerContacts.id, contactId), eq(customerContacts.customerId, params.id)));

    return { success: true, message: "Contact person removed." };
  },
};
