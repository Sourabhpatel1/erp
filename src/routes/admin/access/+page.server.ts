import { fail, redirect } from "@sveltejs/kit";
import { and, asc, eq } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import {
  users,
  organizationMembers,
  roles,
  rolePermissions,
  userRoleAssignments,
  userPermissionOverrides,
} from "$lib/server/db/schemas/authentication";
import {
  erpModules,
  memberRoles,
  permissionActions,
  permissionEffectTypes,
  type ErpModule,
  type MemberRole,
  type PermissionAction,
  type PermissionEffect,
} from "$lib/enums/authentication";

function requireAdmin(locals: App.Locals) {
  if (!locals.user || (!locals.isSystemAdmin && !locals.isOrgAdmin)) {
    return false;
  }
  return true;
}

export const load: PageServerLoad = async ({ locals }) => {
  if (!requireAdmin(locals)) {
    throw redirect(303, "/");
  }
  if (!locals.org) {
    throw redirect(303, "/org/new");
  }

  const orgId = locals.org.id;

  const [members, allUsers, orgRoles, orgRolePerms, assignments, overrides] =
    await Promise.all([
      db
        .select({
          id: organizationMembers.id,
          userId: organizationMembers.userId,
          baseRole: organizationMembers.baseRole,
          isOrgAdmin: organizationMembers.isOrgAdmin,
          isActive: organizationMembers.isActive,
          joinedAt: organizationMembers.joinedAt,
          fullName: users.fullName,
          email: users.email,
          isSystemAdmin: users.isSystemAdmin,
        })
        .from(organizationMembers)
        .innerJoin(users, eq(organizationMembers.userId, users.id))
        .where(eq(organizationMembers.organizationId, orgId))
        .orderBy(asc(users.fullName)),

      db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          status: users.status,
        })
        .from(users)
        .orderBy(asc(users.fullName)),

      db
        .select()
        .from(roles)
        .where(eq(roles.organizationId, orgId))
        .orderBy(asc(roles.name)),

      db
        .select()
        .from(rolePermissions)
        .where(eq(rolePermissions.organizationId, orgId)),

      db
        .select({
          id: userRoleAssignments.id,
          userId: userRoleAssignments.userId,
          roleId: userRoleAssignments.roleId,
          roleName: roles.name,
        })
        .from(userRoleAssignments)
        .innerJoin(roles, eq(userRoleAssignments.roleId, roles.id))
        .where(eq(userRoleAssignments.organizationId, orgId)),

      db
        .select()
        .from(userPermissionOverrides)
        .where(eq(userPermissionOverrides.organizationId, orgId)),
    ]);

  const memberUserIds = new Set(members.map((m) => m.userId));
  const availableUsers = allUsers.filter((u) => !memberUserIds.has(u.id));

  return {
    org: locals.org,
    members,
    availableUsers,
    roles: orgRoles,
    rolePermissions: orgRolePerms,
    assignments,
    overrides,
    erpModules,
    memberRoles,
    permissionActions,
    permissionEffectTypes,
  };
};

export const actions: Actions = {
  addMember: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can manage access permissions." });
    }
    const formData = await request.formData();
    const userId = String(formData.get("userId") || "").trim();
    const baseRole = String(formData.get("baseRole") || "VIEWER") as MemberRole;
    const isOrgAdmin = formData.get("isOrgAdmin") === "on";

    if (!userId) return fail(400, { error: "Please select a user." });

    try {
      await db.insert(organizationMembers).values({
        organizationId: locals.org.id,
        userId,
        baseRole,
        isOrgAdmin: isOrgAdmin || baseRole === "OWNER" || baseRole === "ADMIN",
        isActive: true,
      });
      return { success: true, message: "User added to organization." };
    } catch (err: unknown) {
      return fail(400, {
        error: err instanceof Error ? err.message : "Failed to add member.",
      });
    }
  },

  updateMember: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can manage access permissions." });
    }
    const formData = await request.formData();
    const memberId = String(formData.get("memberId") || "").trim();
    const baseRole = String(formData.get("baseRole") || "VIEWER") as MemberRole;
    const isOrgAdmin = formData.get("isOrgAdmin") === "on";
    const isActive = formData.get("isActive") !== "false";

    if (!memberId) return fail(400, { error: "Member ID is required." });

    const [target] = await db
      .select()
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.id, memberId),
          eq(organizationMembers.organizationId, locals.org.id),
        ),
      )
      .limit(1);

    if (!target) return fail(404, { error: "Member not found." });
    if (target.userId === locals.user?.id && !isActive) {
      return fail(400, { error: "You cannot deactivate your own membership." });
    }

    await db
      .update(organizationMembers)
      .set({
        baseRole,
        isOrgAdmin,
        isActive,
      })
      .where(eq(organizationMembers.id, memberId));

    return { success: true, message: "Member role and access updated." };
  },

  removeMember: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can manage access permissions." });
    }
    const formData = await request.formData();
    const memberId = String(formData.get("memberId") || "").trim();

    const [target] = await db
      .select()
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.id, memberId),
          eq(organizationMembers.organizationId, locals.org.id),
        ),
      )
      .limit(1);

    if (!target) return fail(404, { error: "Member not found." });
    if (target.userId === locals.user?.id) {
      return fail(400, { error: "You cannot remove yourself from the organization." });
    }

    await db.delete(organizationMembers).where(eq(organizationMembers.id, memberId));
    return { success: true, message: "Member removed from organization." };
  },

  createRole: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can manage roles." });
    }
    const formData = await request.formData();
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "").trim().toUpperCase() || null;
    const description = String(formData.get("description") || "").trim() || null;

    if (!name || name.length < 2) {
      return fail(400, { error: "Role name is required." });
    }

    try {
      await db.insert(roles).values({
        organizationId: locals.org.id,
        name,
        code,
        description,
        isSystemRole: false,
        isActive: true,
      });
      return { success: true, message: `Role "${name}" created.` };
    } catch (err: unknown) {
      return fail(400, {
        error: err instanceof Error ? err.message : "Failed to create role.",
      });
    }
  },

  saveRolePermissions: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can manage role permissions." });
    }
    const formData = await request.formData();
    const roleId = String(formData.get("roleId") || "").trim();
    const rawJson = String(formData.get("permissionsJson") || "[]");

    if (!roleId) return fail(400, { error: "Role ID is required." });

    let items: { module: ErpModule; action: PermissionAction; effect: PermissionEffect }[] = [];
    try {
      items = JSON.parse(rawJson);
    } catch {
      return fail(400, { error: "Invalid permissions payload." });
    }

    await db
      .delete(rolePermissions)
      .where(
        and(
          eq(rolePermissions.organizationId, locals.org.id),
          eq(rolePermissions.roleId, roleId),
        ),
      );

    if (items.length > 0) {
      await db.insert(rolePermissions).values(
        items.map((item) => ({
          organizationId: locals.org!.id,
          roleId,
          module: item.module,
          tableName: null,
          action: item.action,
          effect: item.effect,
        })),
      );
    }

    return { success: true, message: "Role permissions saved." };
  },

  assignRole: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can assign roles." });
    }
    const formData = await request.formData();
    const userId = String(formData.get("userId") || "").trim();
    const roleId = String(formData.get("roleId") || "").trim();

    if (!userId || !roleId) {
      return fail(400, { error: "User and role are required." });
    }

    try {
      await db.insert(userRoleAssignments).values({
        organizationId: locals.org.id,
        userId,
        roleId,
        assignedByUserId: locals.user?.id ?? null,
      });
      return { success: true, message: "Role assigned to user." };
    } catch (err: unknown) {
      return fail(400, {
        error: err instanceof Error ? err.message : "Role already assigned or invalid.",
      });
    }
  },

  unassignRole: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can unassign roles." });
    }
    const formData = await request.formData();
    const assignmentId = String(formData.get("assignmentId") || "").trim();
    if (!assignmentId) return fail(400, { error: "Assignment ID is required." });

    await db
      .delete(userRoleAssignments)
      .where(
        and(
          eq(userRoleAssignments.id, assignmentId),
          eq(userRoleAssignments.organizationId, locals.org.id),
        ),
      );

    return { success: true, message: "Role assignment removed." };
  },

  saveUserOverride: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can manage permission overrides." });
    }
    const formData = await request.formData();
    const userId = String(formData.get("userId") || "").trim();
    const module = String(formData.get("module") || "") as ErpModule;
    const action = String(formData.get("action") || "") as PermissionAction;
    const effect = String(formData.get("effect") || "ALLOW") as PermissionEffect;
    const reason = String(formData.get("reason") || "").trim() || null;

    if (!userId || !module || !action) {
      return fail(400, { error: "User, module, and action are required." });
    }

    // Remove existing override for same (org, user, module, action) before inserting
    await db
      .delete(userPermissionOverrides)
      .where(
        and(
          eq(userPermissionOverrides.organizationId, locals.org.id),
          eq(userPermissionOverrides.userId, userId),
          eq(userPermissionOverrides.module, module),
          eq(userPermissionOverrides.action, action),
        ),
      );

    await db.insert(userPermissionOverrides).values({
      organizationId: locals.org.id,
      userId,
      module,
      tableName: null,
      action,
      effect,
      reason,
      configuredByUserId: locals.user?.id ?? null,
    });

    return { success: true, message: "User permission override saved." };
  },

  deleteUserOverride: async ({ request, locals }) => {
    if (!requireAdmin(locals) || !locals.org) {
      return fail(403, { error: "Only administrators can remove permission overrides." });
    }
    const formData = await request.formData();
    const overrideId = String(formData.get("overrideId") || "").trim();
    if (!overrideId) return fail(400, { error: "Override ID is required." });

    await db
      .delete(userPermissionOverrides)
      .where(
        and(
          eq(userPermissionOverrides.id, overrideId),
          eq(userPermissionOverrides.organizationId, locals.org.id),
        ),
      );

    return { success: true, message: "Permission override deleted." };
  },
};
