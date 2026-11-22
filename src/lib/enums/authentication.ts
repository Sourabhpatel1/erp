export const userStatuses = [
  "INVITED",
  "ACTIVE",
  "SUSPENDED",
  "DEACTIVATED",
] as const;
export type UserStatus = (typeof userStatuses)[number];

export const memberRoles = [
  "OWNER",
  "ADMIN",
  "MANAGER",
  "ACCOUNTANT",
  "OPERATOR",
  "VIEWER",
  "CUSTOM",
] as const;
export type MemberRole = (typeof memberRoles)[number];

export const permissionActions = [
  "READ",
  "CREATE",
  "UPDATE",
  "DELETE",
  "POST",
  "VOID",
  "APPROVE",
  "EXPORT",
  "MANAGE_ACCESS",
] as const;
export type PermissionAction = (typeof permissionActions)[number];

export const permissionEffectTypes = ["ALLOW", "DENY"] as const;
export type PermissionEffect = (typeof permissionEffectTypes)[number];

export const erpModules = [
  "ORGANIZATIONS",
  "USERS_AND_ACCESS",
  "ACCOUNTS",
  "JOURNAL_VOUCHERS",
  "TAXES",
  "PRODUCTS",
  "SERVICES",
  "WAREHOUSES",
  "STOCK_ACCOUNTING",
  "VENDORS",
  "CUSTOMERS",
  "PURCHASE_QUOTATIONS",
  "PURCHASE_ORDERS",
  "PURCHASE_INVOICES",
  "PURCHASE_RETURNS",
  "SALES_QUOTATIONS",
  "SALES_ORDERS",
  "SALES_INVOICES",
  "SALES_RETURNS",
  "ASSETS",
  "EMPLOYEES",
  "PAYROLL",
  "STOCK_REPORTS",
  "FINANCIAL_REPORTS",
] as const;
export type ErpModule = (typeof erpModules)[number];

export const erpTables = [
  "organizations",
  "organization_addresses",
  "organization_contacts",
  "users",
  "sessions",
  "organization_members",
  "roles",
  "role_permissions",
  "user_role_assignments",
  "user_permission_overrides",
  "accounts",
  "journals",
  "journal_entries",
  "taxes",
  "tax_components",
  "units",
  "warehouses",
  "products",
  "services",
  "product_stock",
  "stock_movements",
  "customers",
  "customer_addresses",
  "customer_contacts",
  "vendors",
  "vendor_addresses",
  "vendor_contacts",
  "purchase_terms",
  "purchase_documents",
  "purchase_doc_line_items",
  "sales_terms",
  "sales_documents",
  "sales_doc_line_items",
  "asset_depreciation_rules",
  "assets",
  "asset_depreciation_schedules",
  "asset_disposals",
  "departments",
  "employees",
  "salary_structures",
  "salary_structure_components",
  "employee_salary_assignments",
  "payroll_runs",
  "payslips",
  "payslip_components",
] as const;
export type ErpTable = (typeof erpTables)[number];
