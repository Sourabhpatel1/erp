import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  customers,
  customerAddresses,
  customerContacts,
} from "$lib/server/db/schemas/parties";
import { accounts } from "$lib/server/db/schemas/accounting";
import { organizationTypes, type OrganizationType } from "$lib/enums/organizations";
import { salutations, type Salutation } from "$lib/enums/shared";
import { indiaStates, type StateName, type DistrictName } from "$lib/validation-schemas/states";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgAccounts = await db
    .select({
      id: accounts.id,
      name: accounts.name,
      code: accounts.code,
      type: accounts.type,
      subType: accounts.subType,
    })
    .from(accounts)
    .where(and(eq(accounts.organizationId, locals.org.id), eq(accounts.isGroup, false)))
    .orderBy(asc(accounts.name));

  return {
    accounts: orgAccounts,
    organizationTypes,
    salutations,
    indiaStates,
  };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    if (!locals.org) {
      return fail(400, { error: "No active organization." });
    }

    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const type = String(formData.get("type") || "") as OrganizationType;
    const code = String(formData.get("code") || "").trim() || null;
    const hasGst = formData.get("hasGst") === "on";
    const gstin = hasGst ? String(formData.get("gstin") || "").trim().toUpperCase() : null;
    let accountId = String(formData.get("accountId") || "").trim() || null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Customer legal business name is required." });
    }

    if (hasGst && (!gstin || gstin.length !== 15)) {
      return fail(400, { error: "A valid 15-character GSTIN is required when GST registered." });
    }

    // Default to an accounts receivable account if none selected
    if (!accountId) {
      const defaultReceivable = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.organizationId, locals.org.id),
            eq(accounts.subType, "RECEIVABLES"),
            eq(accounts.isGroup, false),
          ),
        )
        .limit(1);

      if (defaultReceivable.length > 0) {
        accountId = defaultReceivable[0].id;
      } else {
        return fail(400, { error: "Please select a ledger account for this customer." });
      }
    }

    try {
      const [newCust] = await db
        .insert(customers)
        .values({
          organizationId: locals.org.id,
          accountId,
          name,
          type,
          code,
          gstRegistration: hasGst,
          gstin,
        })
        .returning();

      // Parse dynamic addresses JSON
      const rawAddresses = String(formData.get("addressesJson") || "[]");
      let addressesList: Array<{
        title: string;
        address: string;
        state: StateName;
        district: DistrictName;
        city: string;
        postalCode: string;
        emailAddress?: string | null;
        contactNumber?: string | null;
        isDefault?: boolean;
      }> = [];

      try {
        addressesList = JSON.parse(rawAddresses);
      } catch {
        addressesList = [];
      }

      // Ensure at least one address has isDefault if any addresses exist
      if (addressesList.length > 0 && !addressesList.some((a) => a.isDefault)) {
        addressesList[0].isDefault = true;
      }

      for (const addr of addressesList) {
        if (addr.address && addr.state && addr.district && addr.city && addr.postalCode) {
          await db.insert(customerAddresses).values({
            customerId: newCust.id,
            title: addr.title || "Primary Office",
            address: addr.address,
            state: addr.state,
            district: addr.district,
            city: addr.city,
            postalCode: addr.postalCode,
            emailAddress: addr.emailAddress || null,
            contactNumber: addr.contactNumber || null,
            isDefault: Boolean(addr.isDefault),
          });
        }
      }

      // Parse dynamic contacts JSON
      const rawContacts = String(formData.get("contactsJson") || "[]");
      let contactsList: Array<{
        salutation: Salutation;
        name: string;
        designation: string;
        emailAddress: string;
        contactNumber: string;
        comments?: string | null;
        isDefault?: boolean;
      }> = [];

      try {
        contactsList = JSON.parse(rawContacts);
      } catch {
        contactsList = [];
      }

      if (contactsList.length > 0 && !contactsList.some((c) => c.isDefault)) {
        contactsList[0].isDefault = true;
      }

      for (const cont of contactsList) {
        if (cont.name && cont.designation && cont.emailAddress && cont.contactNumber) {
          await db.insert(customerContacts).values({
            customerId: newCust.id,
            salutation: cont.salutation || "Mr.",
            name: cont.name,
            designation: cont.designation,
            emailAddress: cont.emailAddress,
            contactNumber: cont.contactNumber,
            comments: cont.comments || null,
            isDefault: Boolean(cont.isDefault),
          });
        }
      }

      throw redirect(303, `/parties/customers/${newCust.id}?created=true`);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "status" in err && "location" in err) {
        throw err;
      }
      const message = err instanceof Error ? err.message : "Failed to create customer.";
      return fail(500, { error: message });
    }
  },
};
