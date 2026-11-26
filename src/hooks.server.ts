import { redirect } from "@sveltejs/kit";
import type { Handle } from "@sveltejs/kit/hooks";
import { count } from "drizzle-orm";
import { db } from "$lib/server/db";
import { users } from "$lib/server/db/schemas/authentication";
import {
  SESSION_COOKIE_NAME,
  validateSessionToken,
} from "$lib/server/auth/session";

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
    } else {
      event.locals.user = null;
      event.locals.session = null;
      event.locals.org = null;
      event.locals.member = null;
      event.locals.isSystemAdmin = false;
      event.locals.isOrgAdmin = false;
    }
  } else {
    event.locals.user = null;
    event.locals.session = null;
    event.locals.org = null;
    event.locals.member = null;
    event.locals.isSystemAdmin = false;
    event.locals.isOrgAdmin = false;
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

  // System admin routes protection
  if (pathname.startsWith("/admin") && !event.locals.isSystemAdmin) {
    throw redirect(303, "/");
  }

  return resolve(event);
};
