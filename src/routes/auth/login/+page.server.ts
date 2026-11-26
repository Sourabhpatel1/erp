import { fail, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { users } from "$lib/server/db/schemas/authentication";
import { verifyPassword } from "$lib/server/auth/password";
import {
  createSession,
  generateSessionToken,
  setSessionTokenCookie,
} from "$lib/server/auth/session";

export const load: PageServerLoad = async ({ locals, url }) => {
  if (locals.user) {
    const redirectTo = url.searchParams.get("redirectTo") || "/";
    throw redirect(303, redirectTo);
  }
  return {};
};

export const actions: Actions = {
  default: async ({ request, cookies, url, getClientAddress }) => {
    const formData = await request.formData();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");

    if (!email || !password) {
      return fail(400, { error: "Please enter your email and password." });
    }

    const matchedUsers = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (matchedUsers.length === 0) {
      return fail(400, { error: "Invalid email or password." });
    }

    const user = matchedUsers[0];

    if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
      return fail(403, { error: "Your account is inactive. Please contact your system administrator." });
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      return fail(400, { error: "Invalid email or password." });
    }

    // Update last login timestamp
    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, user.id));

    // Create session token and cookie
    const token = generateSessionToken();
    const session = await createSession(token, user.id, {
      ipAddress: getClientAddress(),
      userAgent: request.headers.get("user-agent"),
    });

    setSessionTokenCookie(cookies, token, session.expiresAt);

    const redirectTo = url.searchParams.get("redirectTo") || "/";
    throw redirect(303, redirectTo);
  },
};
