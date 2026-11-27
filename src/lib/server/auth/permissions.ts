import { and, eq, inArray, isNull, gt, or } from "drizzle-orm";
import { db } from "../db";
import {
  roles,
  rolePermissions,
  userRoleAssignments,
  userPermissionOverrides,
  type OrganizationMember,
} from "../db/schemas/authentication";
import {
  erpModules,
  permissionActions,
  type ErpModule,
  type MemberRole,
  type PermissionAction,
} from "$lib/enums/authentication";

export type EffectivePermissions = Record<ErpModule, PermissionAction[]>;

const ALL_ACTIONS: PermissionAction[] = [...permissionActions];
const OPERATIONAL_ACTIONS: PermissionAction[] = [
  "READ",
  "CREATE",
  "UPDATE",
  "DELETE",
  "POST",
  "VOID",
  "APPROVE",
  "EXPORT",
];

function buildBaseRoleDefaults(baseRole: MemberRole): Map<ErpModule, Set<PermissionAction>> {
  const map = new Map<ErpModule, Set<PermissionAction>>();
  for (const mod of erpModules) {
    map.set(mod, new Set());
  }

  if (baseRole === "OWNER" || baseRole === "ADMIN") {
    for (const mod of erpModules) {
      map.set(mod, new Set(ALL_ACTIONS));
    }
    return map;
  }

  if (baseRole === "MANAGER") {
    for (const mod of erpModules) {
      if (mod !== "USERS_AND_ACCESS") {
        map.set(mod, new Set(OPERATIONAL_ACTIONS));
      }
    }
    return map;
  }

  if (baseRole === "ACCOUNTANT") {
    const accountantModules: ErpModule[] = [
      "ACCOUNTS",
      "JOURNAL_VOUCHERS",
      "TAXES",
      "SALES_QUOTATIONS",
      "SALES_ORDERS",
      "SALES_INVOICES",
      "SALES_RETURNS",
      "PURCHASE_QUOTATIONS",
      "PURCHASE_ORDERS",
      "PURCHASE_INVOICES",
      "PURCHASE_RETURNS",
      "CUSTOMERS",
      "VENDORS",
      "ASSETS",
      "PAYROLL",
      "FINANCIAL_REPORTS",
      "STOCK_REPORTS",
    ];
    for (const mod of accountantModules) {
      map.set(mod, new Set(["READ", "CREATE", "UPDATE", "POST", "VOID", "EXPORT"]));
    }
    for (const mod of ["PRODUCTS", "SERVICES", "WAREHOUSES", "EMPLOYEES"] as ErpModule[]) {
      map.set(mod, new Set(["READ"]));
    }
    return map;
  }

  if (baseRole === "OPERATOR") {
    const operatorModules: ErpModule[] = [
      "SALES_QUOTATIONS",
      "SALES_ORDERS",
      "SALES_INVOICES",
      "SALES_RETURNS",
      "PURCHASE_QUOTATIONS",
      "PURCHASE_ORDERS",
      "PURCHASE_INVOICES",
      "PURCHASE_RETURNS",
      "PRODUCTS",
      "SERVICES",
      "WAREHOUSES",
      "STOCK_ACCOUNTING",
      "CUSTOMERS",
      "VENDORS",
      "STOCK_REPORTS",
    ];
    for (const mod of operatorModules) {
      map.set(mod, new Set(["READ", "CREATE", "UPDATE"]));
    }
    for (const mod of ["ACCOUNTS", "TAXES"] as ErpModule[]) {
      map.set(mod, new Set(["READ"]));
    }
    return map;
  }

  if (baseRole === "VIEWER") {
    for (const mod of erpModules) {
      if (mod !== "USERS_AND_ACCESS") {
        map.set(mod, new Set(["READ"]));
      }
    }
    return map;
  }

  // CUSTOM: starts empty; driven strictly by assigned roles & user overrides
  return map;
}

export async function evaluateUserPermissions(params: {
  userId: string;
  organizationId: string | null;
  member: OrganizationMember | null;
  isSystemAdmin: boolean;
  isOrgAdmin: boolean;
}): Promise<EffectivePermissions> {
  const { userId, organizationId, member, isSystemAdmin, isOrgAdmin } = params;

  const result = {} as EffectivePermissions;

  // System admins and org admins have full permissions across all modules
  if (isSystemAdmin || isOrgAdmin || member?.baseRole === "OWNER" || member?.baseRole === "ADMIN") {
    for (const mod of erpModules) {
      result[mod] = [...ALL_ACTIONS];
    }
    return result;
  }

  // No active organization or inactive member: empty permissions
  if (!organizationId || !member || !member.isActive) {
    for (const mod of erpModules) {
      result[mod] = [];
    }
    return result;
  }

  // 1. Base role defaults
  const permMap = buildBaseRoleDefaults(member.baseRole);

  // 2. Custom role assignments
  const assignedRoles = await db
    .select({ roleId: userRoleAssignments.roleId })
    .from(userRoleAssignments)
    .innerJoin(roles, eq(userRoleAssignments.roleId, roles.id))
    .where(
      and(
        eq(userRoleAssignments.organizationId, organizationId),
        eq(userRoleAssignments.userId, userId),
        eq(roles.isActive, true),
      ),
    );

  const roleIds = assignedRoles.map((r) => r.roleId);
  if (roleIds.length > 0) {
    const rPerms = await db
      .select()
      .from(rolePermissions)
      .where(
        and(
          eq(rolePermissions.organizationId, organizationId),
          inArray(rolePermissions.roleId, roleIds),
        ),
      );

    // Apply ALLOWs first, then DENYs so explicit DENY on a role wins over ALLOW on another
    for (const p of rPerms) {
      if (p.effect === "ALLOW") {
        permMap.get(p.module)?.add(p.action);
      }
    }
    for (const p of rPerms) {
      if (p.effect === "DENY") {
        permMap.get(p.module)?.delete(p.action);
      }
    }
  }

  // 3. Per-user permission overrides (highest precedence)
  const now = new Date();
  const overrides = await db
    .select()
    .from(userPermissionOverrides)
    .where(
      and(
        eq(userPermissionOverrides.organizationId, organizationId),
        eq(userPermissionOverrides.userId, userId),
        or(
          isNull(userPermissionOverrides.expiresAt),
          gt(userPermissionOverrides.expiresAt, now),
        ),
      ),
    );

  for (const ov of overrides) {
    if (ov.effect === "ALLOW") {
      permMap.get(ov.module)?.add(ov.action);
    } else if (ov.effect === "DENY") {
      permMap.get(ov.module)?.delete(ov.action);
    }
  }

  for (const mod of erpModules) {
    result[mod] = Array.from(permMap.get(mod) ?? []);
  }
  return result;
}

export function hasPermission(
  permissions: EffectivePermissions | null | undefined,
  module: ErpModule,
  action: PermissionAction,
): boolean {
  if (!permissions) return false;
  return permissions[module]?.includes(action) ?? false;
}

export function getAllowedReadModules(permissions: EffectivePermissions | null | undefined): ErpModule[] {
  if (!permissions) return [];
  return erpModules.filter((mod) => permissions[mod]?.includes("READ"));
}

/**
 * Resolve which ERP module(s) a pathname belongs to.
 * Returns null for public/core pages (/, /auth/*, /org/switch).
 */
export function getRouteModules(pathname: string, search = ""): ErpModule[] | null {
  if (
    pathname === "/" ||
    pathname.startsWith("/auth/") ||
    pathname === "/org/switch"
  ) {
    return null;
  }

  if (pathname.startsWith("/admin/access")) return ["USERS_AND_ACCESS"];
  if (pathname.startsWith("/admin")) return ["USERS_AND_ACCESS"];
  if (pathname.startsWith("/settings/taxes")) return ["TAXES"];
  if (pathname.startsWith("/org")) return ["ORGANIZATIONS"];

  if (pathname.startsWith("/accounting/reports/gst")) return ["FINANCIAL_REPORTS", "TAXES"];
  if (pathname.startsWith("/accounting/reports")) return ["FINANCIAL_REPORTS"];
  if (pathname.startsWith("/accounting/journals")) return ["JOURNAL_VOUCHERS"];
  if (pathname.startsWith("/accounting")) return ["ACCOUNTS"];

  if (pathname.startsWith("/sales")) {
    return ["SALES_INVOICES", "SALES_ORDERS", "SALES_QUOTATIONS", "SALES_RETURNS"];
  }
  if (pathname.startsWith("/purchase")) {
    return ["PURCHASE_INVOICES", "PURCHASE_ORDERS", "PURCHASE_QUOTATIONS", "PURCHASE_RETURNS"];
  }

  if (pathname.startsWith("/parties/customers")) return ["CUSTOMERS"];
  if (pathname.startsWith("/parties/vendors")) return ["VENDORS"];
  if (pathname.startsWith("/parties")) {
    if (search.includes("tab=vendors")) return ["VENDORS"];
    if (search.includes("tab=customers")) return ["CUSTOMERS"];
    return ["CUSTOMERS", "VENDORS"];
  }

  if (pathname.startsWith("/inventory/stock")) return ["STOCK_REPORTS", "STOCK_ACCOUNTING"];
  if (pathname.startsWith("/inventory/movements")) return ["STOCK_REPORTS", "STOCK_ACCOUNTING"];
  if (pathname.startsWith("/inventory")) return ["PRODUCTS", "SERVICES", "WAREHOUSES"];

  if (pathname.startsWith("/assets")) return ["ASSETS"];
  if (pathname.startsWith("/hr/payroll")) return ["PAYROLL"];
  if (pathname.startsWith("/hr/employees")) return ["EMPLOYEES"];
  if (pathname.startsWith("/hr")) return ["EMPLOYEES", "PAYROLL"];

  return null;
}

/**
 * Infer required PermissionAction from HTTP method + SvelteKit form action query.
 */
export function getRequiredActionForRequest(
  method: string,
  pathname: string,
  search: string,
): PermissionAction {
  if (method === "GET" || method === "HEAD") {
    return "READ";
  }

  const action = search.toLowerCase();
  if (action.includes("delete")) return "DELETE";
  if (action.includes("void") || action.includes("cancel") || action.includes("dispose")) {
    return "VOID";
  }
  if (action.includes("post")) return "POST";
  if (action.includes("approve")) return "APPROVE";
  if (action.includes("create") || pathname.endsWith("/new")) return "CREATE";
  if (action.includes("update") || action.includes("edit") || pathname.endsWith("/edit")) {
    return "UPDATE";
  }

  return "UPDATE";
}
