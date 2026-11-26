import {
  check,
  index,
  integer,
  snakeCase,
  text,
  unique,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import {
  erpModules,
  erpTables,
  memberRoles,
  permissionActions,
  permissionEffectTypes,
  userStatuses,
} from "#lib/enums/authentication.ts";
import { organizations } from "./organizations";
import { timestamps, uuidText } from "./shared-fields";

export const users = snakeCase.table(
  "users",
  {
    id: uuidText(),
    email: text().unique().notNull(),
    username: text().unique(),
    fullName: text().notNull(),
    phoneNumber: text(),
    passwordHash: text().notNull(),
    isSystemAdmin: integer({ mode: "boolean" }).notNull().default(false),
    status: text({ enum: userStatuses }).notNull().default("INVITED"),
    lastLoginAt: integer({ mode: "timestamp" }),
    ...timestamps,
  },
  (table) => [
    index("idx_users_status").on(table.status),
    index("idx_users_email").on(table.email),
  ],
);

export const sessions = snakeCase.table(
  "sessions",
  {
    id: uuidText(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activeOrganizationId: text().references(() => organizations.id, {
      onDelete: "set null",
    }),
    tokenHash: text().unique().notNull(),
    ipAddress: text(),
    userAgent: text(),
    expiresAt: integer({ mode: "timestamp" }).notNull(),
    revokedAt: integer({ mode: "timestamp" }),
    ...timestamps,
  },
  (table) => [
    index("idx_sessions_user_id").on(table.userId),
    index("idx_sessions_expires_at").on(table.expiresAt),
  ],
);

export const organizationMembers = snakeCase.table(
  "organization_members",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    baseRole: text({ enum: memberRoles }).notNull().default("VIEWER"),
    isOrgAdmin: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    joinedAt: integer({ mode: "timestamp" })
      .notNull()
      .$default(() => new Date()),
    ...timestamps,
  },
  (table) => [
    unique("uq_org_member").on(table.organizationId, table.userId),
    index("idx_org_members_org_active").on(
      table.organizationId,
      table.isActive,
    ),
    index("idx_org_members_user").on(table.userId),
  ],
);

export const roles = snakeCase.table(
  "roles",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text().notNull(),
    code: text(),
    description: text(),
    isSystemRole: integer({ mode: "boolean" }).notNull().default(false),
    isActive: integer({ mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (table) => [
    unique("uq_role_name_per_org").on(table.organizationId, table.name),
    unique("uq_role_code_per_org").on(table.organizationId, table.code),
    index("idx_roles_org_active").on(table.organizationId, table.isActive),
  ],
);

export const rolePermissions = snakeCase.table(
  "role_permissions",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    roleId: text()
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),

    module: text({ enum: erpModules }).notNull(),
    tableName: text({ enum: erpTables }),
    action: text({ enum: permissionActions }).notNull(),
    effect: text({ enum: permissionEffectTypes }).notNull().default("ALLOW"),

    allowedColumnsJson: text(),
    rowFilterExpr: text(),
    ...timestamps,
  },
  (table) => [
    unique("uq_role_perm_scope").on(
      table.roleId,
      table.module,
      table.tableName,
      table.action,
    ),
    index("idx_role_perms_org_role").on(table.organizationId, table.roleId),
    index("idx_role_perms_module_table").on(
      table.organizationId,
      table.module,
      table.tableName,
    ),
  ],
);

export const userRoleAssignments = snakeCase.table(
  "user_role_assignments",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: text()
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedByUserId: text().references(() => users.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (table) => [
    unique("uq_user_role_per_org").on(
      table.organizationId,
      table.userId,
      table.roleId,
    ),
    index("idx_user_roles_org_user").on(table.organizationId, table.userId),
  ],
);

export const userPermissionOverrides = snakeCase.table(
  "user_permission_overrides",
  {
    id: uuidText(),
    organizationId: text()
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    module: text({ enum: erpModules }).notNull(),
    tableName: text({ enum: erpTables }),
    action: text({ enum: permissionActions }).notNull(),
    effect: text({ enum: permissionEffectTypes }).notNull(),

    allowedColumnsJson: text(),
    rowFilterExpr: text(),
    reason: text(),
    configuredByUserId: text().references(() => users.id, {
      onDelete: "set null",
    }),
    expiresAt: integer({ mode: "timestamp" }),
    ...timestamps,
  },
  (table) => [
    check(
      "chk_user_perm_override_expiry",
      sql`${table.expiresAt} IS NULL OR ${table.expiresAt} > ${table.createdAt}`,
    ),
    unique("uq_user_perm_override_scope").on(
      table.organizationId,
      table.userId,
      table.module,
      table.tableName,
      table.action,
    ),
    index("idx_user_perm_overrides_org_user").on(
      table.organizationId,
      table.userId,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type OrganizationMember = typeof organizationMembers.$inferSelect;
export type NewOrganizationMember = typeof organizationMembers.$inferInsert;
export type Role = typeof roles.$inferSelect;
export type NewRole = typeof roles.$inferInsert;
export type RolePermission = typeof rolePermissions.$inferSelect;
export type NewRolePermission = typeof rolePermissions.$inferInsert;
export type UserRoleAssignment = typeof userRoleAssignments.$inferSelect;
export type UserPermissionOverride = typeof userPermissionOverrides.$inferSelect;
