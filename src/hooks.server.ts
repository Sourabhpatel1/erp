import { error, redirect } from "@sveltejs/kit";
import type { Handle } from "@sveltejs/kit/hooks";
import { count } from "drizzle-orm";
import { db } from "$lib/server/db";
import { users } from "$lib/server/db/schemas/authentication";
import {
  SESSION_COOKIE_NAME,
  validateSessionToken,
} from "$lib/server/auth/session";
import {
  evaluateUserPermissions,
  getRequiredActionForRequest,
  getRouteModules,
  hasPermission,
} from "$lib/server/auth/permissions";

let hasUsersCached: boolean | null = null;

export const handle: Handle = async ({ event, resolve }) => {
  const token = event.cookies.get(SESSION_COOKIE_NAME);

  if (token) {
    const sessionResult = await validateSessionToken(token);
    if (sessionResult) {
      event.locals.user = sessionResult.user;
      event.locals.session = sessionResult.session;
      event.locals.org = sessionResult.activeOrg;
      event.locals.member = sessionResult.orgMember;
      event.locals.isSystemAdmin = Boolean(sessionResult.user.isSystemAdmin);
      event.locals.isOrgAdmin =
        Boolean(sessionResult.user.isSystemAdmin) ||
        Boolean(sessionResult.orgMember?.isOrgAdmin) ||
        sessionResult.orgMember?.baseRole === "OWNER" ||
        sessionResult.orgMember?.baseRole === "ADMIN";
      event.locals.permissions = await evaluateUserPermissions({
        userId: sessionResult.user.id,
        organizationId: sessionResult.activeOrg?.id ?? null,
        member: sessionResult.orgMember,
        isSystemAdmin: event.locals.isSystemAdmin,
        isOrgAdmin: event.locals.isOrgAdmin,
      });
    } else {
      event.locals.user = null;
      event.locals.session = null;
      event.locals.org = null;
      event.locals.member = null;
      event.locals.isSystemAdmin = false;
      event.locals.isOrgAdmin = false;
      event.locals.permissions = null;
    }
  } else {
    event.locals.user = null;
    event.locals.session = null;
    event.locals.org = null;
    event.locals.member = null;
    event.locals.isSystemAdmin = false;
    event.locals.isOrgAdmin = false;
    event.locals.permissions = null;
  }

  const pathname = event.url.pathname;

  // Check if system has any users (bootstrap check)
  if (hasUsersCached !== true) {
    const [{ totalUsers }] = await db.select({ totalUsers: count() }).from(users);
    if (totalUsers === 0) {
      if (!pathname.startsWith("/auth/setup-admin") && !pathname.startsWith("/api/")) {
        throw redirect(303, "/auth/setup-admin");
      }
      return resolve(event);
    }
    hasUsersCached = true;
  }

  // If system has users, prevent re-accessing /auth/setup-admin
  if (pathname.startsWith("/auth/setup-admin")) {
    throw redirect(303, "/auth/login");
  }

  // Public auth routes
  const isAuthRoute = pathname.startsWith("/auth/login");

  if (!event.locals.user && !isAuthRoute) {
    throw redirect(303, `/auth/login?redirectTo=${encodeURIComponent(pathname)}`);
  }

  if (event.locals.user && isAuthRoute) {
    throw redirect(303, "/");
  }

  // Admin routes protection:
  // - /admin/access: System Admins or Organization Admins
  // - /admin/users (and other /admin/*): System Admins only
  if (pathname.startsWith("/admin/access")) {
    if (!event.locals.isSystemAdmin && !event.locals.isOrgAdmin) {
      throw error(403, "Access denied: Administrator privileges are required to manage permissions.");
    }
  } else if (pathname.startsWith("/admin") && !event.locals.isSystemAdmin) {
    throw error(403, "Access denied: System Administrator privileges are required.");
  }

  // Resource & action-level permission enforcement
  const requiredModules = getRouteModules(pathname, event.url.search);
  const allowFirstOrgSetup = pathname.startsWith("/org/new") && !event.locals.org;
  if (requiredModules && !allowFirstOrgSetup && event.locals.user) {
    const requiredAction = getRequiredActionForRequest(
      event.request.method,
      pathname,
      event.url.search,
    );
    const allowed = requiredModules.some((mod) =>
      hasPermission(event.locals.permissions, mod, requiredAction),
    );
    if (!allowed) {
      throw error(
        403,
        `Access denied: missing ${requiredAction} permission for ${requiredModules.join(" / ")}.`,
      );
    }
  }

  return resolve(event);
};
