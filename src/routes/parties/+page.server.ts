import { fail, redirect } from "@sveltejs/kit";
import { eq, and, asc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  customers,
  customerAddresses,
  customerContacts,
  vendors,
  vendorAddresses,
  vendorContacts,
} from "$lib/server/db/schemas/parties";
import { accounts } from "$lib/server/db/schemas/accounting";
import { getCustomerLedger, getVendorLedger } from "$lib/server/accounting/party-ledger";
import { organizationTypes, type OrganizationType } from "$lib/enums/organizations";
import { salutations, type Salutation } from "$lib/enums/shared";
import { indiaStates, type StateName, type DistrictName } from "$lib/validation-schemas/states";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  // Query customers with their addresses and contacts
  const orgCustomers = await db
    .select()
    .from(customers)
    .where(eq(customers.organizationId, orgId))
    .orderBy(asc(customers.name));

  const allCustAddresses = await db.select().from(customerAddresses);
  const allCustContacts = await db.select().from(customerContacts);

  const orgVendors = await db
    .select()
    .from(vendors)
    .where(eq(vendors.organizationId, orgId))
    .orderBy(asc(vendors.name));

  const [customerLedgers, vendorLedgers] = await Promise.all([
    Promise.all(orgCustomers.map((c) => getCustomerLedger(orgId, c.id))),
    Promise.all(orgVendors.map((v) => getVendorLedger(orgId, v.id))),
  ]);

  const populatedCustomers = orgCustomers.map((cust, i) => ({
    ...cust,
    balance: customerLedgers[i]?.balance ?? 0,
    addresses: allCustAddresses.filter((a) => a.customerId === cust.id),
    contacts: allCustContacts.filter((c) => c.customerId === cust.id),
  }));

  // Query vendors with their addresses and contacts
  const allVendAddresses = await db.select().from(vendorAddresses);
  const allVendContacts = await db.select().from(vendorContacts);

  const populatedVendors = orgVendors.map((vend, i) => ({
    ...vend,
    balance: vendorLedgers[i]?.balance ?? 0,
    addresses: allVendAddresses.filter((a) => a.vendorId === vend.id),
    contacts: allVendContacts.filter((c) => c.vendorId === vend.id),
  }));

  // Query available sub-ledger accounts (Receivables for customers, Payables for vendors)
  const orgAccounts = await db
    .select({
      id: accounts.id,
      name: accounts.name,
      code: accounts.code,
      type: accounts.type,
      subType: accounts.subType,
    })
    .from(accounts)
    .where(and(eq(accounts.organizationId, orgId), eq(accounts.isGroup, false)))
    .orderBy(asc(accounts.name));

  return {
    customers: populatedCustomers,
    vendors: populatedVendors,
    accounts: orgAccounts,
    organizationTypes,
    salutations,
    indiaStates,
  };
};

export const actions: Actions = {
  createCustomer: async ({ request, locals }) => {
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
      return fail(400, { error: "Customer name is required." });
    }

    if (hasGst && (!gstin || gstin.length !== 15)) {
      return fail(400, { error: "A valid 15-character GSTIN is required when GST registered." });
    }

    // Fallback: If no account was chosen, link to default Accounts Receivable account if one exists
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
        return fail(400, { error: "Please select an Accounts Receivable ledger account for this customer." });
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

      // Read optional address
      const addressLine = String(formData.get("address") || "").trim();
      const state = String(formData.get("state") || "") as StateName;
      const district = String(formData.get("district") || "") as DistrictName;
      const city = String(formData.get("city") || "").trim();
      const postalCode = String(formData.get("postalCode") || "").trim();
      const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
      const contactNumber = String(formData.get("contactNumber") || "").trim() || null;

      if (addressLine && state && district && city && postalCode) {
        await db.insert(customerAddresses).values({
          customerId: newCust.id,
          title: "Primary Office / Billing",
          address: addressLine,
          state,
          district,
          city,
          postalCode,
          emailAddress,
          contactNumber,
        });
      }

      // Read optional contact person
      const contactName = String(formData.get("contactName") || "").trim();
      const contactSalutation = String(formData.get("contactSalutation") || "Mr.") as Salutation;
      const contactDesignation = String(formData.get("contactDesignation") || "").trim();
      const contactEmail = String(formData.get("contactEmail") || "").trim();
      const contactPhone = String(formData.get("contactPhone") || "").trim();

      if (contactName && contactDesignation && contactEmail && contactPhone) {
        await db.insert(customerContacts).values({
          customerId: newCust.id,
          salutation: contactSalutation,
          name: contactName,
          designation: contactDesignation,
          emailAddress: contactEmail,
          contactNumber: contactPhone,
        });
      }

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create customer.";
      return fail(500, { error: message });
    }
  },

  createVendor: async ({ request, locals }) => {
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
      return fail(400, { error: "Vendor name is required." });
    }

    if (hasGst && (!gstin || gstin.length !== 15)) {
      return fail(400, { error: "A valid 15-character GSTIN is required when GST registered." });
    }

    // Fallback: If no account was chosen, link to default Accounts Payable account if one exists
    if (!accountId) {
      const defaultPayable = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.organizationId, locals.org.id),
            eq(accounts.subType, "PAYABLES"),
            eq(accounts.isGroup, false),
          ),
        )
        .limit(1);

      if (defaultPayable.length > 0) {
        accountId = defaultPayable[0].id;
      } else {
        return fail(400, { error: "Please select an Accounts Payable ledger account for this vendor." });
      }
    }

    try {
      const [newVend] = await db
        .insert(vendors)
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

      // Address
      const addressLine = String(formData.get("address") || "").trim();
      const state = String(formData.get("state") || "") as StateName;
      const district = String(formData.get("district") || "") as DistrictName;
      const city = String(formData.get("city") || "").trim();
      const postalCode = String(formData.get("postalCode") || "").trim();
      const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
      const contactNumber = String(formData.get("contactNumber") || "").trim() || null;

      if (addressLine && state && district && city && postalCode) {
        await db.insert(vendorAddresses).values({
          vendorId: newVend.id,
          title: "Principal Place of Business",
          address: addressLine,
          state,
          district,
          city,
          postalCode,
          emailAddress,
          contactNumber,
        });
      }

      // Contact
      const contactName = String(formData.get("contactName") || "").trim();
      const contactSalutation = String(formData.get("contactSalutation") || "Mr.") as Salutation;
      const contactDesignation = String(formData.get("contactDesignation") || "").trim();
      const contactEmail = String(formData.get("contactEmail") || "").trim();
      const contactPhone = String(formData.get("contactPhone") || "").trim();

      if (contactName && contactDesignation && contactEmail && contactPhone) {
        await db.insert(vendorContacts).values({
          vendorId: newVend.id,
          salutation: contactSalutation,
          name: contactName,
          designation: contactDesignation,
          emailAddress: contactEmail,
          contactNumber: contactPhone,
        });
      }

      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create vendor.";
      return fail(500, { error: message });
    }
  },

  deleteCustomer: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    await db.delete(customers).where(and(eq(customers.id, id), eq(customers.organizationId, locals.org.id)));
    return { success: true };
  },

  deleteVendor: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active org." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    await db.delete(vendors).where(and(eq(vendors.id, id), eq(vendors.organizationId, locals.org.id)));
    return { success: true };
  },

  addCustomerAddress: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const customerId = String(formData.get("customerId") || "");
    const title = String(formData.get("title") || "").trim() || "Office";
    const address = String(formData.get("address") || "").trim();
    const state = String(formData.get("state") || "") as StateName;
    const district = String(formData.get("district") || "") as DistrictName;
    const city = String(formData.get("city") || "").trim();
    const postalCode = String(formData.get("postalCode") || "").trim();
    const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
    const contactNumber = String(formData.get("contactNumber") || "").trim() || null;

    if (!customerId || !address || !state || !district || !city || !postalCode) {
      return fail(400, { error: "Please fill in all required address fields." });
    }

    const [cust] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.organizationId, locals.org.id)));
    if (!cust) return fail(404, { error: "Customer not found." });

    try {
      await db.insert(customerAddresses).values({
        customerId,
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

  deleteCustomerAddress: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    const customerId = String(formData.get("customerId") || "");

    const [cust] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.organizationId, locals.org.id)));
    if (!cust) return fail(404, { error: "Customer not found." });

    await db.delete(customerAddresses).where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerId, customerId)));
    return { success: true };
  },

  addCustomerContact: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const customerId = String(formData.get("customerId") || "");
    const salutation = String(formData.get("salutation") || "Mr.") as Salutation;
    const name = String(formData.get("name") || "").trim();
    const designation = String(formData.get("designation") || "").trim();
    const emailAddress = String(formData.get("emailAddress") || "").trim();
    const contactNumber = String(formData.get("contactNumber") || "").trim();
    const comments = String(formData.get("comments") || "").trim() || null;

    if (!customerId || !name || !designation || !emailAddress || !contactNumber) {
      return fail(400, { error: "Please fill in all required contact person fields." });
    }

    const [cust] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.organizationId, locals.org.id)));
    if (!cust) return fail(404, { error: "Customer not found." });

    try {
      await db.insert(customerContacts).values({
        customerId,
        salutation,
        name,
        designation,
        emailAddress,
        contactNumber,
        comments,
      });
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add contact.";
      return fail(500, { error: message });
    }
  },

  deleteCustomerContact: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    const customerId = String(formData.get("customerId") || "");

    const [cust] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.organizationId, locals.org.id)));
    if (!cust) return fail(404, { error: "Customer not found." });

    await db.delete(customerContacts).where(and(eq(customerContacts.id, id), eq(customerContacts.customerId, customerId)));
    return { success: true };
  },

  addVendorAddress: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const vendorId = String(formData.get("vendorId") || "");
    const title = String(formData.get("title") || "").trim() || "Office";
    const address = String(formData.get("address") || "").trim();
    const state = String(formData.get("state") || "") as StateName;
    const district = String(formData.get("district") || "") as DistrictName;
    const city = String(formData.get("city") || "").trim();
    const postalCode = String(formData.get("postalCode") || "").trim();
    const emailAddress = String(formData.get("emailAddress") || "").trim() || null;
    const contactNumber = String(formData.get("contactNumber") || "").trim() || null;

    if (!vendorId || !address || !state || !district || !city || !postalCode) {
      return fail(400, { error: "Please fill in all required address fields." });
    }

    const [vend] = await db
      .select({ id: vendors.id })
      .from(vendors)
      .where(and(eq(vendors.id, vendorId), eq(vendors.organizationId, locals.org.id)));
    if (!vend) return fail(404, { error: "Vendor not found." });

    try {
      await db.insert(vendorAddresses).values({
        vendorId,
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

  deleteVendorAddress: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    const vendorId = String(formData.get("vendorId") || "");

    const [vend] = await db
      .select({ id: vendors.id })
      .from(vendors)
      .where(and(eq(vendors.id, vendorId), eq(vendors.organizationId, locals.org.id)));
    if (!vend) return fail(404, { error: "Vendor not found." });

    await db.delete(vendorAddresses).where(and(eq(vendorAddresses.id, id), eq(vendorAddresses.vendorId, vendorId)));
    return { success: true };
  },

  addVendorContact: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const vendorId = String(formData.get("vendorId") || "");
    const salutation = String(formData.get("salutation") || "Mr.") as Salutation;
    const name = String(formData.get("name") || "").trim();
    const designation = String(formData.get("designation") || "").trim();
    const emailAddress = String(formData.get("emailAddress") || "").trim();
    const contactNumber = String(formData.get("contactNumber") || "").trim();
    const comments = String(formData.get("comments") || "").trim() || null;

    if (!vendorId || !name || !designation || !emailAddress || !contactNumber) {
      return fail(400, { error: "Please fill in all required contact person fields." });
    }

    const [vend] = await db
      .select({ id: vendors.id })
      .from(vendors)
      .where(and(eq(vendors.id, vendorId), eq(vendors.organizationId, locals.org.id)));
    if (!vend) return fail(404, { error: "Vendor not found." });

    try {
      await db.insert(vendorContacts).values({
        vendorId,
        salutation,
        name,
        designation,
        emailAddress,
        contactNumber,
        comments,
      });
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add contact.";
      return fail(500, { error: message });
    }
  },

  deleteVendorContact: async ({ request, locals }) => {
    if (!locals.org) return fail(400, { error: "No active organization." });
    const formData = await request.formData();
    const id = String(formData.get("id") || "");
    const vendorId = String(formData.get("vendorId") || "");

    const [vend] = await db
      .select({ id: vendors.id })
      .from(vendors)
      .where(and(eq(vendors.id, vendorId), eq(vendors.organizationId, locals.org.id)));
    if (!vend) return fail(404, { error: "Vendor not found." });

    await db.delete(vendorContacts).where(and(eq(vendorContacts.id, id), eq(vendorContacts.vendorId, vendorId)));
    return { success: true };
  },
};
