import { db } from "../db";
import { accounts } from "../db/schemas/accounting";
import { taxes, taxComponents } from "../db/schemas/taxes";
import { units } from "../db/schemas/inventories";
import { standardChartOfAccounts, type AccountTemplate } from "./templates/accounting";
import { standardGstTaxes } from "./templates/taxes";

/**
 * Optionally seeds an organization with standard Chart of Accounts,
 * measurement units, and Indian GST tax masters.
 */
export async function seedOrganizationTemplates(organizationId: string): Promise<void> {
  const codeToAccountIdMap = new Map<string, string>();

  // 1. Recursive helper to insert accounts preserving parent-child hierarchy
  async function insertAccountNodes(
    nodes: AccountTemplate[],
    parentId?: string,
  ): Promise<void> {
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

      codeToAccountIdMap.set(node.code, inserted.id);

      if (node.children && node.children.length > 0) {
        await insertAccountNodes(node.children, inserted.id);
      }
    }
  }

  await insertAccountNodes(standardChartOfAccounts);

  // 2. Seed standard measurement units
  const standardUnits = [
    { name: "Pieces", abbr: "pcs" },
    { name: "Numbers", abbr: "nos" },
    { name: "Kilograms", abbr: "kg" },
    { name: "Grams", abbr: "g" },
    { name: "Meters", abbr: "m" },
    { name: "Boxes", abbr: "box" },
    { name: "Hours", abbr: "hr" },
  ];

  for (const unit of standardUnits) {
    await db.insert(units).values({
      organizationId,
      name: unit.name,
      abbr: unit.abbr,
    });
  }

  // 3. Seed standard GST taxes and tax components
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

    for (const comp of taxTemplate.components) {
      const accountId = codeToAccountIdMap.get(comp.accountCode) ?? null;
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
}
