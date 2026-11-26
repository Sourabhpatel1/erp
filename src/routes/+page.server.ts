import { count, eq, and, desc, sql, lte } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { accounts, journals } from "$lib/server/db/schemas/accounting";
import { products, productStock } from "$lib/server/db/schemas/inventories";
import { customers, vendors } from "$lib/server/db/schemas/parties";
import { salesDocs, salesDocLineItems } from "$lib/server/db/schemas/sales";
import { purchaseDocs, purchaseDocLineItems } from "$lib/server/db/schemas/purchase";
import { assets } from "$lib/server/db/schemas/assets";
import { employees } from "$lib/server/db/schemas/human-resources";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.org) {
    return {
      hasOrg: false,
    };
  }

  const orgId = locals.org.id;

  const [
    [{ totalAccounts }],
    [{ totalProducts }],
    [{ totalCustomers }],
    [{ totalVendors }],
    [{ totalEmployees }],
    [{ totalSalesInvoices }],
    [{ totalPurchaseInvoices }],
    stockValuationRows,
    fixedAssetsRows,
    recentSales,
    recentPurchases,
    recentJournals,
  ] = await Promise.all([
    db.select({ totalAccounts: count() }).from(accounts).where(eq(accounts.organizationId, orgId)),
    db.select({ totalProducts: count() }).from(products).where(eq(products.organizationId, orgId)),
    db.select({ totalCustomers: count() }).from(customers).where(eq(customers.organizationId, orgId)),
    db.select({ totalVendors: count() }).from(vendors).where(eq(vendors.organizationId, orgId)),
    db.select({ totalEmployees: count() }).from(employees).where(eq(employees.organizationId, orgId)),
    db.select({ totalSalesInvoices: count() }).from(salesDocs).where(eq(salesDocs.organizationId, orgId)),
    db.select({ totalPurchaseInvoices: count() }).from(purchaseDocs).where(eq(purchaseDocs.organizationId, orgId)),

    // Total Inventory Stock Valuation
    db
      .select({
        totalValuation: sql<number>`SUM(${productStock.remainingQuantity} * ${productStock.unitPrice})`,
      })
      .from(productStock)
      .innerJoin(products, eq(productStock.productId, products.id))
      .where(eq(products.organizationId, orgId)),

    // Total Fixed Assets & Net Book Value
    db
      .select({
        totalCost: sql<number>`SUM(${assets.purchaseCost})`,
        totalAccDep: sql<number>`SUM(${assets.accumulatedDepreciation})`,
      })
      .from(assets)
      .where(eq(assets.organizationId, orgId)),

    // Recent 5 Sales Invoices
    db
      .select({
        id: salesDocs.id,
        number: salesDocs.number,
        type: salesDocs.type,
        status: salesDocs.status,
        date: salesDocs.date,
        customerName: customers.name,
      })
      .from(salesDocs)
      .innerJoin(customers, eq(salesDocs.customerId, customers.id))
      .where(eq(salesDocs.organizationId, orgId))
      .orderBy(desc(salesDocs.date), desc(salesDocs.createdAt))
      .limit(5),

    // Recent 5 Purchase Invoices
    db
      .select({
        id: purchaseDocs.id,
        number: purchaseDocs.number,
        type: purchaseDocs.type,
        status: purchaseDocs.status,
        date: purchaseDocs.date,
        vendorName: vendors.name,
      })
      .from(purchaseDocs)
      .innerJoin(vendors, eq(purchaseDocs.vendorId, vendors.id))
      .where(eq(purchaseDocs.organizationId, orgId))
      .orderBy(desc(purchaseDocs.date), desc(purchaseDocs.createdAt))
      .limit(5),

    // Recent 5 Journals
    db
      .select({
        id: journals.id,
        number: journals.number,
        type: journals.type,
        status: journals.status,
        date: journals.date,
        narration: journals.narration,
      })
      .from(journals)
      .where(eq(journals.organizationId, orgId))
      .orderBy(desc(journals.date), desc(journals.createdAt))
      .limit(5),
  ]);

  const inventoryValuation = Number(stockValuationRows[0]?.totalValuation || 0);
  const fixedAssetsCost = Number(fixedAssetsRows[0]?.totalCost || 0);
  const fixedAssetsAccDep = Number(fixedAssetsRows[0]?.totalAccDep || 0);
  const fixedAssetsNetBookValue = fixedAssetsCost - fixedAssetsAccDep;

  return {
    hasOrg: true,
    organization: locals.org,
    stats: {
      accounts: totalAccounts,
      products: totalProducts,
      customers: totalCustomers,
      vendors: totalVendors,
      employees: totalEmployees,
      salesInvoices: totalSalesInvoices,
      purchaseInvoices: totalPurchaseInvoices,
      inventoryValuation,
      fixedAssetsCost,
      fixedAssetsNetBookValue,
    },
    recentSales,
    recentPurchases,
    recentJournals,
  };
};
