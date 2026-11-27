import { eq, and } from "drizzle-orm";
import type { LayoutServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { organizations } from "$lib/server/db/schemas/organizations";
import { organizationMembers } from "$lib/server/db/schemas/authentication";
import { getAllowedReadModules } from "$lib/server/auth/permissions";

export const load: LayoutServerLoad = async ({ locals }) => {
  let userOrgs: { id: string; name: string; type: string }[] = [];

  if (locals.user) {
    if (locals.isSystemAdmin) {
      // System admin can access all organizations
      userOrgs = await db
        .select({
          id: organizations.id,
          name: organizations.name,
          type: organizations.type,
        })
        .from(organizations);
    } else {
      userOrgs = await db
        .select({
          id: organizations.id,
          name: organizations.name,
          type: organizations.type,
        })
        .from(organizationMembers)
        .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
        .where(
          and(
            eq(organizationMembers.userId, locals.user.id),
            eq(organizationMembers.isActive, true),
          ),
        );
    }
  }

  return {
    user: locals.user
      ? {
          id: locals.user.id,
          email: locals.user.email,
          fullName: locals.user.fullName,
          isSystemAdmin: locals.user.isSystemAdmin,
        }
      : null,
    activeOrg: locals.org,
    isSystemAdmin: locals.isSystemAdmin,
    isOrgAdmin: locals.isOrgAdmin,
    allowedModules: getAllowedReadModules(locals.permissions),
    userOrgs,
  };
};
