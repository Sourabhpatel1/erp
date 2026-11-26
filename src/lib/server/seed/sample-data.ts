import { drizzle } from "drizzle-orm/libsql";
import { hashPassword } from "../auth/password";
import { users, organizationMembers } from "../db/schemas/authentication";
import {
  organizations,
  organizationAddresses,
  organizationContacts,
} from "../db/schemas/organizations";
import { accounts, journals, journalEntries } from "../db/schemas/accounting";
import { taxes, taxComponents } from "../db/schemas/taxes";
import {
  units,
  warehouses,
  products,
  services,
  productStock,
  stockMovements,
} from "../db/schemas/inventories";
import {
  customers,
  customerAddresses,
  customerContacts,
  vendors,
  vendorAddresses,
  vendorContacts,
} from "../db/schemas/parties";
import { salesDocs, salesDocLineItems } from "../db/schemas/sales";
import { purchaseDocs, purchaseDocLineItems } from "../db/schemas/purchase";
import { assetDepreciationRules, assets } from "../db/schemas/assets";
import { departments, employees } from "../db/schemas/human-resources";
import {
  standardChartOfAccounts,
  type AccountTemplate,
} from "./templates/accounting";
import { standardGstTaxes } from "./templates/taxes";

const db = drizzle(process.env.DATABASE_URL || "file:src/data/app.sqlite");

async function seedTemplatesForOrg(organizationId: string) {
  const codeToAccountId = new Map<string, string>();

  async function insertAccountNodes(nodes: AccountTemplate[], parentId?: string) {
    for (const node of nodes) {
      const [inserted] = await db
        .insert(accounts)
        .values({
          organizationId,
          parentId: parentId ?? null,
          name: node.name,
          code: node.code,
          type: node.type,
          subType: node.subType,
          cashFlowType: node.cashFlowType,
          normalBalance: node.normalBalance,
          isGroup: node.isGroup,
          description: node.description ?? null,
        })
        .returning();

      codeToAccountId.set(node.code, inserted.id);
      if (node.children && node.children.length > 0) {
        await insertAccountNodes(node.children, inserted.id);
      }
    }
  }

  await insertAccountNodes(standardChartOfAccounts);

  const unitMap = new Map<string, string>();
  const standardUnits = [
    { name: "Pieces", abbr: "pcs" },
    { name: "Numbers", abbr: "nos" },
    { name: "Kilograms", abbr: "kg" },
    { name: "Grams", abbr: "g" },
    { name: "Meters", abbr: "m" },
    { name: "Boxes", abbr: "box" },
    { name: "Hours", abbr: "hr" },
  ];

  for (const u of standardUnits) {
    const [inserted] = await db
      .insert(units)
      .values({ organizationId, name: u.name, abbr: u.abbr })
      .returning();
    unitMap.set(u.abbr, inserted.id);
  }

  const taxMap = new Map<string, { id: string; rateBps: number }>();
  for (const taxTemplate of standardGstTaxes) {
    const [taxRecord] = await db
      .insert(taxes)
      .values({
        organizationId,
        name: taxTemplate.name,
        code: taxTemplate.code,
        rateBps: taxTemplate.rateBps,
        isCompound: false,
        isActive: true,
      })
      .returning();

    taxMap.set(taxTemplate.code, { id: taxRecord.id, rateBps: taxRecord.rateBps });

    for (const comp of taxTemplate.components) {
      const accountId = codeToAccountId.get(comp.accountCode) ?? null;
      await db.insert(taxComponents).values({
        taxId: taxRecord.id,
        accountId,
        componentType: comp.type,
        name: comp.name,
        rateBps: comp.rateBps,
        sortOrder: comp.sortOrder,
      });
    }
  }

  return { codeToAccountId, unitMap, taxMap };
}

async function main() {
  console.log("Seeding sample ERP data for review...");

  // 1. Users
  const adminPasswordHash = await hashPassword("Admin@123");
  const userPasswordHash = await hashPassword("User@123");

  const [adminUser] = await db
    .insert(users)
    .values({
      email: "admin@acme.in",
      username: "admin",
      fullName: "Rajesh Sharma",
      phoneNumber: "+91 98201 11223",
      passwordHash: adminPasswordHash,
      isSystemAdmin: true,
      status: "ACTIVE",
    })
    .returning();

  const [financeUser] = await db
    .insert(users)
    .values({
      email: "finance@acme.in",
      username: "finance",
      fullName: "Priya Deshmukh",
      phoneNumber: "+91 98202 33445",
      passwordHash: userPasswordHash,
      isSystemAdmin: false,
      status: "ACTIVE",
    })
    .returning();

  // 2. Organizations
  const [acmeOrg] = await db
    .insert(organizations)
    .values({
      name: "Acme Precision Engineering Pvt. Ltd.",
      type: "PRIVATE_LIMITED_COMPANY",
      registrationId: "U29100MH2020PTC123456",
      gstRegistration: true,
      gstin: "27AABCA1234F1Z5",
    })
    .returning();

  const [bharatOrg] = await db
    .insert(organizations)
    .values({
      name: "Bharat Cloud Solutions LLP",
      type: "LIMITED_LIABILITY_PARTNERSHIP",
      registrationId: "AAJ-4582",
      gstRegistration: true,
      gstin: "29AABCB5678G1Z2",
    })
    .returning();

  // Organization Memberships
  await db.insert(organizationMembers).values([
    {
      organizationId: acmeOrg.id,
      userId: adminUser.id,
      baseRole: "ADMIN",
      isOrgAdmin: true,
      isActive: true,
    },
    {
      organizationId: acmeOrg.id,
      userId: financeUser.id,
      baseRole: "ACCOUNTANT",
      isOrgAdmin: false,
      isActive: true,
    },
    {
      organizationId: bharatOrg.id,
      userId: adminUser.id,
      baseRole: "ADMIN",
      isOrgAdmin: true,
      isActive: true,
    },
  ]);

  // Organization Addresses & Contacts
  const [acmeHqAddr] = await db
    .insert(organizationAddresses)
    .values([
      {
        organizationId: acmeOrg.id,
        title: "Mumbai Corporate HQ",
        address: "Plot C-42, MIDC Industrial Area, Andheri East",
        state: "Maharashtra",
        district: "Mumbai Suburban",
        city: "Mumbai",
        postalCode: "400093",
        emailAddress: "accounts@acme.in",
        contactNumber: "+91 22 4001 8800",
        isDefault: true,
      },
      {
        organizationId: acmeOrg.id,
        title: "Pune Manufacturing Plant",
        address: "Sector 7, Chakan Industrial Estate",
        state: "Maharashtra",
        district: "Pune",
        city: "Pune",
        postalCode: "410501",
        emailAddress: "plant.pune@acme.in",
        contactNumber: "+91 20 6712 4400",
        isDefault: false,
      },
    ])
    .returning();

  await db.insert(organizationContacts).values([
    {
      organizationId: acmeOrg.id,
      salutation: "Mr.",
      name: "Rajesh Sharma",
      designation: "Managing Director",
      emailAddress: "rajesh@acme.in",
      contactNumber: "+91 98201 11223",
      comments: "Authorized GST Signatory",
      isDefault: true,
    },
    {
      organizationId: acmeOrg.id,
      salutation: "Ms.",
      name: "Priya Deshmukh",
      designation: "Chief Financial Officer",
      emailAddress: "finance@acme.in",
      contactNumber: "+91 98202 33445",
      isDefault: false,
    },
  ]);

  await db.insert(organizationAddresses).values({
    organizationId: bharatOrg.id,
    title: "Bengaluru Tech Park Office",
    address: "Level 5, Prestige Tech Park, Outer Ring Road",
    state: "Karnataka",
    district: "Bengaluru Urban",
    city: "Bengaluru",
    postalCode: "560103",
    emailAddress: "billing@bharatcloud.in",
    contactNumber: "+91 80 4123 9900",
    isDefault: true,
  });

  await db.insert(organizationContacts).values({
    organizationId: bharatOrg.id,
    salutation: "Mr.",
    name: "Vikram Nair",
    designation: "Designated Partner",
    emailAddress: "vikram@bharatcloud.in",
    contactNumber: "+91 99001 55443",
    isDefault: true,
  });

  // 3. Seed Accounts, Units, Taxes for both Orgs
  const acmeTemplates = await seedTemplatesForOrg(acmeOrg.id);
  await seedTemplatesForOrg(bharatOrg.id);

  const acc = (code: string) => {
    const id = acmeTemplates.codeToAccountId.get(code);
    if (!id) throw new Error(`Missing seeded account code: ${code}`);
    return id;
  };
  const unit = (abbr: string) => {
    const id = acmeTemplates.unitMap.get(abbr);
    if (!id) throw new Error(`Missing unit: ${abbr}`);
    return id;
  };
  const tax = (code: string) => {
    const t = acmeTemplates.taxMap.get(code);
    if (!t) throw new Error(`Missing tax: ${code}`);
    return t;
  };

  // 4. Customers (with multiple addresses & contacts, default flagged)
  const [custTata] = await db
    .insert(customers)
    .values({
      organizationId: acmeOrg.id,
      accountId: acc("1030"),
      name: "Tata Motors Commercial Vehicles Ltd.",
      code: "CUST-001",
      type: "PUBLIC_LIMITED_COMPANY",
      gstRegistration: true,
      gstin: "27AAACT2727Q1ZW",
    })
    .returning();

  const [tataBillingAddr] = await db
    .insert(customerAddresses)
    .values([
      {
        customerId: custTata.id,
        title: "Pimpri Registered Works",
        address: "Bombay-Pune Road, Pimpri",
        state: "Maharashtra",
        district: "Pune",
        city: "Pune",
        postalCode: "411018",
        emailAddress: "ap.pimpri@tatamotors.com",
        contactNumber: "+91 20 6613 2000",
        isDefault: true,
      },
      {
        customerId: custTata.id,
        title: "Jamshedpur Assembly Plant",
        address: "Telco Colony, Jamshedpur",
        state: "Jharkhand",
        district: "East Singhbhum",
        city: "Jamshedpur",
        postalCode: "831010",
        emailAddress: "receiving.jsr@tatamotors.com",
        contactNumber: "+91 657 669 1000",
        isDefault: false,
      },
    ])
    .returning();

  await db.insert(customerContacts).values([
    {
      customerId: custTata.id,
      salutation: "Mr.",
      name: "Arvind Kulkarni",
      designation: "Head of Procurement",
      emailAddress: "arvind.k@tatamotors.com",
      contactNumber: "+91 98230 12345",
      isDefault: true,
    },
    {
      customerId: custTata.id,
      salutation: "Ms.",
      name: "Sneha Joshi",
      designation: "Accounts Payable Lead",
      emailAddress: "sneha.j@tatamotors.com",
      contactNumber: "+91 98230 67890",
      isDefault: false,
    },
  ]);

  const [custMahindra] = await db
    .insert(customers)
    .values({
      organizationId: acmeOrg.id,
      accountId: acc("1030"),
      name: "Mahindra Logistics Ltd.",
      code: "CUST-002",
      type: "PUBLIC_LIMITED_COMPANY",
      gstRegistration: true,
      gstin: "27AABCM1234E1Z9",
    })
    .returning();

  const [mahindraAddr] = await db
    .insert(customerAddresses)
    .values({
      customerId: custMahindra.id,
      title: "Kandivali Corporate Hub",
      address: "Arena Space, JVLR, Jogeshwari East",
      state: "Maharashtra",
      district: "Mumbai Suburban",
      city: "Mumbai",
      postalCode: "400060",
      emailAddress: "billing@mahindralogistics.com",
      contactNumber: "+91 22 6836 7900",
      isDefault: true,
    })
    .returning();

  await db.insert(customerContacts).values({
    customerId: custMahindra.id,
    salutation: "Ms.",
    name: "Neha Kapoor",
    designation: "Supply Chain Manager",
    emailAddress: "neha.kapoor@mahindralogistics.com",
    contactNumber: "+91 98190 44556",
    isDefault: true,
  });

  const [custApex] = await db
    .insert(customers)
    .values({
      organizationId: acmeOrg.id,
      accountId: acc("1030"),
      name: "Apex Retail Enterprises",
      code: "CUST-003",
      type: "PROPRIETORSHIP",
      gstRegistration: false,
      gstin: null,
    })
    .returning();

  await db.insert(customerAddresses).values({
    customerId: custApex.id,
    title: "Thane Retail Outlet",
    address: "Shop 14, Ghodbunder Road",
    state: "Maharashtra",
    district: "Thane",
    city: "Thane",
    postalCode: "400607",
    contactNumber: "+91 98211 77889",
    isDefault: true,
  });

  await db.insert(customerContacts).values({
    customerId: custApex.id,
    salutation: "Mr.",
    name: "Suresh Agarwal",
    designation: "Proprietor",
    emailAddress: "suresh@apexretail.in",
    contactNumber: "+91 98211 77889",
    isDefault: true,
  });

  // 5. Vendors
  const [vendSteel] = await db
    .insert(vendors)
    .values({
      organizationId: acmeOrg.id,
      accountId: acc("2010"),
      name: "Bharat Steel & Alloys Ltd.",
      code: "VEND-001",
      type: "PUBLIC_LIMITED_COMPANY",
      gstRegistration: true,
      gstin: "27AAACB1234M1Z1",
    })
    .returning();

  const [steelAddr] = await db
    .insert(vendorAddresses)
    .values([
      {
        vendorId: vendSteel.id,
        title: "Kalamboli Steel Yard",
        address: "Plot 18, Steel Market, Kalamboli",
        state: "Maharashtra",
        district: "Raigad",
        city: "Navi Mumbai",
        postalCode: "410218",
        emailAddress: "sales@bharatsteel.in",
        contactNumber: "+91 22 2742 5500",
        isDefault: true,
      },
      {
        vendorId: vendSteel.id,
        title: "Nashik Foundry Unit",
        address: "MIDC Ambad, Nashik",
        state: "Maharashtra",
        district: "Nashik",
        city: "Nashik",
        postalCode: "422010",
        isDefault: false,
      },
    ])
    .returning();

  await db.insert(vendorContacts).values({
    vendorId: vendSteel.id,
    salutation: "Mr.",
    name: "Ramesh Iyer",
    designation: "Regional Sales Director",
    emailAddress: "ramesh.iyer@bharatsteel.in",
    contactNumber: "+91 98204 88776",
    isDefault: true,
  });

  const [vendPackaging] = await db
    .insert(vendors)
    .values({
      organizationId: acmeOrg.id,
      accountId: acc("2010"),
      name: "Western Industrial Packaging Co.",
      code: "VEND-002",
      type: "PARTNERSHIP",
      gstRegistration: true,
      gstin: "24AAACW9876K1Z3",
    })
    .returning();

  const [packAddr] = await db
    .insert(vendorAddresses)
    .values({
      vendorId: vendPackaging.id,
      title: "Vapi Corrugated Works",
      address: "GIDC Phase II, Vapi",
      state: "Gujarat",
      district: "Valsad",
      city: "Vapi",
      postalCode: "396195",
      emailAddress: "orders@westernpack.in",
      contactNumber: "+91 260 242 1199",
      isDefault: true,
    })
    .returning();

  await db.insert(vendorContacts).values({
    vendorId: vendPackaging.id,
    salutation: "Mr.",
    name: "Kiran Patel",
    designation: "Managing Partner",
    emailAddress: "kiran@westernpack.in",
    contactNumber: "+91 98251 22334",
    isDefault: true,
  });

  // 6. Warehouses, Products & Services
  const [whMumbai] = await db
    .insert(warehouses)
    .values({
      organizationId: acmeOrg.id,
      name: "Mumbai Central Depot",
      location: "MIDC Andheri East",
      state: "Maharashtra",
      district: "Mumbai Suburban",
      postalCode: "400093",
      emailAddress: "depot.mum@acme.in",
      contactNumber: "+91 22 4001 8810",
    })
    .returning();

  await db.insert(warehouses).values({
    organizationId: acmeOrg.id,
    name: "Pune Chakan Plant Store",
    location: "Sector 7, Chakan",
    state: "Maharashtra",
    district: "Pune",
    postalCode: "410501",
    emailAddress: "store.pune@acme.in",
    contactNumber: "+91 20 6712 4410",
  });

  const gst18 = tax("GST18");
  const gst12 = tax("GST12");

  const [prodShaft] = await db
    .insert(products)
    .values({
      organizationId: acmeOrg.id,
      inventoryAccountId: acc("1040"),
      costAccountId: acc("5010"),
      unitId: unit("pcs"),
      purchaseTaxId: gst18.id,
      salesTaxId: gst18.id,
      name: "CNC Machined Drive Shaft",
      type: "FINISHED_GOOD",
      valuationMethod: "FIFO",
      hsnCode: "84831099",
      sku: "ACM-SHF-101",
      reorderLevel: 25,
      description: "High-precision alloy steel transmission drive shaft",
    })
    .returning();

  const [prodFlange] = await db
    .insert(products)
    .values({
      organizationId: acmeOrg.id,
      inventoryAccountId: acc("1040"),
      costAccountId: acc("5010"),
      unitId: unit("nos"),
      purchaseTaxId: gst18.id,
      salesTaxId: gst18.id,
      name: "Forged Steel Mounting Flange",
      type: "FINISHED_GOOD",
      valuationMethod: "FIFO",
      hsnCode: "73079190",
      sku: "ACM-FLG-204",
      reorderLevel: 50,
      description: "Industrial heavy-duty forged flange",
    })
    .returning();

  await db.insert(products).values([
    {
      organizationId: acmeOrg.id,
      inventoryAccountId: acc("1040"),
      costAccountId: acc("5010"),
      unitId: unit("kg"),
      purchaseTaxId: gst18.id,
      salesTaxId: gst18.id,
      name: "EN24 Alloy Steel Round Bar",
      type: "RAW_MATERIAL",
      valuationMethod: "WEIGHTED_AVERAGE",
      hsnCode: "72283029",
      sku: "RAW-EN24-01",
      reorderLevel: 500,
    },
    {
      organizationId: acmeOrg.id,
      inventoryAccountId: acc("1040"),
      costAccountId: acc("5010"),
      unitId: unit("box"),
      purchaseTaxId: gst12.id,
      salesTaxId: gst12.id,
      name: "Heavy Duty Corrugated Export Box",
      type: "CONSUMABLE",
      valuationMethod: "FIFO",
      hsnCode: "48191010",
      sku: "PKG-BOX-09",
      reorderLevel: 100,
    },
  ]);

  const [svcCalibration] = await db
    .insert(services)
    .values({
      organizationId: acmeOrg.id,
      costAccountId: acc("5020"),
      unitId: unit("hr"),
      purchaseTaxId: gst18.id,
      salesTaxId: gst18.id,
      name: "Precision CNC Calibration & Testing",
      code: "SVC-CAL-01",
      sacCode: "998719",
      description: "On-site laser alignment and dimensional inspection service",
    })
    .returning();

  // 7. Journal Vouchers (Opening Capital + Operating Expense + Draft)
  const d1 = new Date();
  d1.setDate(d1.getDate() - 20);
  const d2 = new Date();
  d2.setDate(d2.getDate() - 12);
  const d3 = new Date();
  d3.setDate(d3.getDate() - 5);

  const [jv1] = await db
    .insert(journals)
    .values({
      organizationId: acmeOrg.id,
      type: "RECEIPT",
      status: "POSTED",
      date: d1,
      number: "RV-2026-0001",
      narration: "Initial share capital infusion into HDFC Bank Current Account",
      referenceDoc: "NEFT-CAP-9001",
      postedAt: d1,
    })
    .returning();

  await db.insert(journalEntries).values([
    {
      journalId: jv1.id,
      accountId: acc("1020"), // Bank Accounts
      entryType: "DEBIT",
      amount: 250000000, // ₹25,00,000.00
      remarks: "Capital deposit received",
    },
    {
      journalId: jv1.id,
      accountId: acc("3010"), // Share Capital
      entryType: "CREDIT",
      amount: 250000000,
      remarks: "Paid-up equity share capital",
    },
  ]);

  const [jv2] = await db
    .insert(journals)
    .values({
      organizationId: acmeOrg.id,
      type: "PAYMENT",
      status: "POSTED",
      date: d2,
      number: "PV-2026-0001",
      narration: "Monthly industrial premises rent & utilities payment",
      referenceDoc: "UTR-4482910",
      postedAt: d2,
    })
    .returning();

  await db.insert(journalEntries).values([
    {
      journalId: jv2.id,
      accountId: acc("6020"), // Rent & Utilities
      entryType: "DEBIT",
      amount: 8500000, // ₹85,000.00
      remarks: "MIDC Andheri HQ Monthly Rent",
    },
    {
      journalId: jv2.id,
      accountId: acc("1020"), // Bank Accounts
      entryType: "CREDIT",
      amount: 8500000,
      remarks: "Paid via HDFC Bank NEFT",
    },
  ]);

  const [jv3] = await db
    .insert(journals)
    .values({
      organizationId: acmeOrg.id,
      type: "JOURNAL",
      status: "DRAFT",
      date: new Date(),
      number: "JV-2026-0001",
      narration: "Month-end accrued professional & audit fees provision (Pending Approval)",
    })
    .returning();

  await db.insert(journalEntries).values([
    {
      journalId: jv3.id,
      accountId: acc("6050"), // Bank & Transaction / Admin Fees
      entryType: "DEBIT",
      amount: 2500000, // ₹25,000.00
      remarks: "Statutory audit & bank retainer",
    },
    {
      journalId: jv3.id,
      accountId: acc("2020"), // Accrued Expenses / Payables
      entryType: "CREDIT",
      amount: 2500000,
      remarks: "Accrued payable",
    },
  ]);

  // 8. Posted Purchase Invoice (Inward Stock + ITC + Journal)
  const [purchJv] = await db
    .insert(journals)
    .values({
      organizationId: acmeOrg.id,
      type: "PURCHASE",
      status: "POSTED",
      date: d2,
      number: "PJ-2026-0001",
      narration: "Purchase Bill PINV-2026-0001 from Bharat Steel & Alloys Ltd.",
      postedAt: d2,
    })
    .returning();

  await db.insert(journalEntries).values([
    { journalId: purchJv.id, accountId: acc("1040"), entryType: "DEBIT", amount: 30000000 }, // ₹3,00,000 Inventory
    { journalId: purchJv.id, accountId: acc("1051"), entryType: "DEBIT", amount: 2700000 },  // ₹27,000 Input CGST
    { journalId: purchJv.id, accountId: acc("1052"), entryType: "DEBIT", amount: 2700000 },  // ₹27,000 Input SGST
    { journalId: purchJv.id, accountId: acc("2010"), entryType: "CREDIT", amount: 35400000 }, // ₹3,54,000 AP
  ]);

  const [purchDoc1] = await db
    .insert(purchaseDocs)
    .values({
      organizationId: acmeOrg.id,
      vendorId: vendSteel.id,
      vendorBillingAddressId: steelAddr.id,
      vendorShippingAddressId: steelAddr.id,
      billingAddressId: acmeHqAddr.id,
      shippingAddressId: acmeHqAddr.id,
      warehouseId: whMumbai.id,
      journalId: purchJv.id,
      type: "INVOICE",
      status: "POSTED",
      date: d2,
      dueDate: new Date(d2.getTime() + 30 * 86400000),
      number: "PINV-2026-0001",
      isItcEligible: true,
      referenceDoc: "BSL/26-27/884",
      remarks: "Initial batch of machined shafts and flanges",
      postedAt: d2,
    })
    .returning();

  await db.insert(purchaseDocLineItems).values([
    {
      purchaseDocId: purchDoc1.id,
      productId: prodShaft.id,
      warehouseId: whMumbai.id,
      taxId: gst18.id,
      taxRate: 1800,
      hsnOrSacCode: "84831099",
      lineNumber: 1,
      price: 200000, // ₹2,000
      quantity: 100,
      discountPercent: 0,
      discountAmount: 0,
      description: "Batch A1 - Tested",
    },
    {
      purchaseDocId: purchDoc1.id,
      productId: prodFlange.id,
      warehouseId: whMumbai.id,
      taxId: gst18.id,
      taxRate: 1800,
      hsnOrSacCode: "73079190",
      lineNumber: 2,
      price: 50000, // ₹500
      quantity: 200,
      discountPercent: 0,
      discountAmount: 0,
    },
  ]);

  // Stock inward batches & movement
  const [shaftStock] = await db
    .insert(productStock)
    .values({
      productId: prodShaft.id,
      warehouseId: whMumbai.id,
      receivedQuantity: 100,
      remainingQuantity: 40, // 60 dispatched via SINV-2026-0001
      unitPrice: 200000,
      batchNo: "BATCH-SHF-001",
    })
    .returning();

  const [flangeStock] = await db
    .insert(productStock)
    .values({
      productId: prodFlange.id,
      warehouseId: whMumbai.id,
      receivedQuantity: 200,
      remainingQuantity: 200,
      unitPrice: 50000,
      batchNo: "BATCH-FLG-001",
    })
    .returning();

  await db.insert(stockMovements).values([
    {
      organizationId: acmeOrg.id,
      productId: prodShaft.id,
      productStockId: shaftStock.id,
      warehouseId: whMumbai.id,
      journalId: purchJv.id,
      accountId: acc("1040"),
      type: "PURCHASE",
      direction: "IN",
      quantity: 100,
      unitPrice: 200000,
      totalValue: 20000000,
      movementDate: d2,
      notes: "PINV-2026-0001",
    },
    {
      organizationId: acmeOrg.id,
      productId: prodFlange.id,
      productStockId: flangeStock.id,
      warehouseId: whMumbai.id,
      journalId: purchJv.id,
      accountId: acc("1040"),
      type: "PURCHASE",
      direction: "IN",
      quantity: 200,
      unitPrice: 50000,
      totalValue: 10000000,
      movementDate: d2,
      notes: "PINV-2026-0001",
    },
  ]);

  // 1 Draft Purchase Order
  const [poDraft] = await db
    .insert(purchaseDocs)
    .values({
      organizationId: acmeOrg.id,
      vendorId: vendPackaging.id,
      vendorBillingAddressId: packAddr.id,
      vendorShippingAddressId: packAddr.id,
      billingAddressId: acmeHqAddr.id,
      shippingAddressId: acmeHqAddr.id,
      warehouseId: whMumbai.id,
      type: "ORDER",
      status: "DRAFT",
      date: new Date(),
      number: "PO-2026-0001",
      isItcEligible: true,
      remarks: "Awaiting vendor confirmation on delivery schedule",
    })
    .returning();

  await db.insert(purchaseDocLineItems).values({
    purchaseDocId: poDraft.id,
    productId: prodFlange.id,
    warehouseId: whMumbai.id,
    taxId: gst18.id,
    taxRate: 1800,
    lineNumber: 1,
    price: 48000,
    quantity: 50,
    discountPercent: 0,
    discountAmount: 0,
  });

  // 9. Posted Sales Tax Invoices (Outward Stock + Revenue + Output GST + Journal)
  const [salesJv1] = await db
    .insert(journals)
    .values({
      organizationId: acmeOrg.id,
      type: "SALES",
      status: "POSTED",
      date: d3,
      number: "SJ-2026-0001",
      narration: "Sales Tax Invoice SINV-2026-0001 to Tata Motors Commercial Vehicles Ltd.",
      postedAt: d3,
    })
    .returning();

  await db.insert(journalEntries).values([
    { journalId: salesJv1.id, accountId: acc("1030"), entryType: "DEBIT", amount: 24780000 }, // ₹2,47,800 AR
    { journalId: salesJv1.id, accountId: acc("4010"), entryType: "CREDIT", amount: 18000000 }, // ₹1,80,000 Product Sales
    { journalId: salesJv1.id, accountId: acc("4020"), entryType: "CREDIT", amount: 3000000 },  // ₹30,000 Service Revenue
    { journalId: salesJv1.id, accountId: acc("2031"), entryType: "CREDIT", amount: 1890000 },  // ₹18,900 Output CGST
    { journalId: salesJv1.id, accountId: acc("2032"), entryType: "CREDIT", amount: 1890000 },  // ₹18,900 Output SGST
    { journalId: salesJv1.id, accountId: acc("5010"), entryType: "DEBIT", amount: 12000000 },  // ₹1,20,000 COGS
    { journalId: salesJv1.id, accountId: acc("1040"), entryType: "CREDIT", amount: 12000000 }, // ₹1,20,000 Inventory Out
  ]);

  const [salesDoc1] = await db
    .insert(salesDocs)
    .values({
      organizationId: acmeOrg.id,
      customerId: custTata.id,
      customerBillingAddressId: tataBillingAddr.id,
      customerShippingAddressId: tataBillingAddr.id,
      billingAddressId: acmeHqAddr.id,
      shippingAddressId: acmeHqAddr.id,
      warehouseId: whMumbai.id,
      journalId: salesJv1.id,
      type: "INVOICE",
      status: "POSTED",
      date: d3,
      dueDate: new Date(d3.getTime() + 30 * 86400000),
      number: "SINV-2026-0001",
      referenceNum: "TM-PO-88412",
      remarks: "Net 30 Days credit terms. Dispatched via BlueDart Freight.",
      postedAt: d3,
    })
    .returning();

  await db.insert(salesDocLineItems).values([
    {
      salesDocId: salesDoc1.id,
      productId: prodShaft.id,
      warehouseId: whMumbai.id,
      taxId: gst18.id,
      taxRate: 1800,
      hsnOrSacCode: "84831099",
      lineNumber: 1,
      price: 300000, // ₹3,000
      quantity: 60,
      discountPercent: 0,
      discountAmount: 0,
      description: "OEM Drive Shaft Assembly",
    },
    {
      salesDocId: salesDoc1.id,
      serviceId: svcCalibration.id,
      taxId: gst18.id,
      taxRate: 1800,
      hsnOrSacCode: "998719",
      lineNumber: 2,
      price: 500000, // ₹5,000/hr
      quantity: 6,
      discountPercent: 0,
      discountAmount: 0,
      description: "On-site laser alignment at Pimpri works",
    },
  ]);

  await db.insert(stockMovements).values({
    organizationId: acmeOrg.id,
    productId: prodShaft.id,
    productStockId: shaftStock.id,
    warehouseId: whMumbai.id,
    journalId: salesJv1.id,
    accountId: acc("1040"),
    type: "SALE",
    direction: "OUT",
    quantity: 60,
    unitPrice: 200000,
    totalValue: 12000000,
    movementDate: d3,
    notes: "SINV-2026-0001",
  });

  // Sales Quotation (Draft)
  const [sq1] = await db
    .insert(salesDocs)
    .values({
      organizationId: acmeOrg.id,
      customerId: custMahindra.id,
      customerBillingAddressId: mahindraAddr.id,
      customerShippingAddressId: mahindraAddr.id,
      billingAddressId: acmeHqAddr.id,
      shippingAddressId: acmeHqAddr.id,
      warehouseId: whMumbai.id,
      type: "QUOTATION",
      status: "DRAFT",
      date: new Date(),
      number: "SQ-2026-0001",
      remarks: "Valid for 15 days from date of issue",
    })
    .returning();

  await db.insert(salesDocLineItems).values({
    salesDocId: sq1.id,
    productId: prodFlange.id,
    warehouseId: whMumbai.id,
    taxId: gst18.id,
    taxRate: 1800,
    hsnOrSacCode: "73079190",
    lineNumber: 1,
    price: 95000, // ₹950
    quantity: 120,
    discountPercent: 500, // 5%
    discountAmount: 570000, // ₹5,700
  });

  // 10. Fixed Assets
  const [depRule] = await db
    .insert(assetDepreciationRules)
    .values({
      organizationId: acmeOrg.id,
      name: "Plant & Machinery WDV 15%",
      code: "DEP-PM-15",
      method: "WRITTEN_DOWN_VALUE",
      frequency: "MONTHLY",
      depreciationRate: 1500, // 15%
      usefulLifeMonths: 120,
      salvageValuePercent: 500, // 5%
      assetAccountId: acc("1510"),
      accumulatedDepreciationAccountId: acc("1590"),
      depreciationExpenseAccountId: acc("6040"),
    })
    .returning();

  await db.insert(assets).values([
    {
      organizationId: acmeOrg.id,
      assetCode: "FA-CNC-001",
      name: "Haas VF-2 5-Axis CNC Machining Center",
      serialNumber: "SN-HS-994821",
      warehouseId: whMumbai.id,
      locationAddressId: acmeHqAddr.id,
      purchaseDate: d1,
      capitalizedDate: d1,
      purchaseCost: 420000000, // ₹42,00,000
      salvageValue: 21000000,
      depreciationRuleId: depRule.id,
      assetAccountId: acc("1510"),
      accumulatedDepreciationAccountId: acc("1590"),
      depreciationExpenseAccountId: acc("6040"),
      status: "ACTIVE",
    },
    {
      organizationId: acmeOrg.id,
      assetCode: "FA-IT-002",
      name: "Dell PowerEdge ERP Server Rack",
      serialNumber: "DL-PE-44120",
      warehouseId: whMumbai.id,
      locationAddressId: acmeHqAddr.id,
      purchaseDate: d1,
      capitalizedDate: d1,
      purchaseCost: 45000000, // ₹4,50,000
      salvageValue: 2250000,
      depreciationRuleId: depRule.id,
      assetAccountId: acc("1510"),
      accumulatedDepreciationAccountId: acc("1590"),
      depreciationExpenseAccountId: acc("6040"),
      status: "ACTIVE",
    },
  ]);

  // 11. HR & Departments
  const [deptEng] = await db
    .insert(departments)
    .values({
      organizationId: acmeOrg.id,
      code: "ENG",
      name: "Precision Engineering",
      description: "CNC production and quality assurance",
    })
    .returning();

  const [deptFin] = await db
    .insert(departments)
    .values({
      organizationId: acmeOrg.id,
      code: "FIN",
      name: "Finance & Accounts",
      description: "Statutory accounting, GST compliance, and treasury",
    })
    .returning();

  await db.insert(employees).values([
    {
      organizationId: acmeOrg.id,
      departmentId: deptFin.id,
      employeeCode: "EMP-001",
      salutation: "Ms.",
      firstName: "Priya",
      lastName: "Deshmukh",
      designation: "Chief Financial Officer",
      emailAddress: "finance@acme.in",
      contactNumber: "+91 98202 33445",
      dateOfJoining: d1,
      employmentType: "FULL_TIME",
      status: "ACTIVE",
    },
    {
      organizationId: acmeOrg.id,
      departmentId: deptEng.id,
      employeeCode: "EMP-002",
      salutation: "Mr.",
      firstName: "Amit",
      lastName: "Verma",
      designation: "Senior CNC Production Lead",
      emailAddress: "amit.verma@acme.in",
      contactNumber: "+91 98205 66778",
      dateOfJoining: d1,
      employmentType: "FULL_TIME",
      status: "ACTIVE",
    },
    {
      organizationId: acmeOrg.id,
      departmentId: deptEng.id,
      employeeCode: "EMP-003",
      salutation: "Ms.",
      firstName: "Kavita",
      lastName: "Menon",
      designation: "Quality Control Engineer",
      emailAddress: "kavita.m@acme.in",
      contactNumber: "+91 98209 11220",
      dateOfJoining: d2,
      employmentType: "FULL_TIME",
      status: "ACTIVE",
    },
  ]);

  console.log("Sample data seeded successfully!");
  console.log("Login credentials:");
  console.log("  System Admin: admin@acme.in / Admin@123");
  console.log("  Accountant:   finance@acme.in / User@123");
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to seed database:", err);
  process.exit(1);
});
