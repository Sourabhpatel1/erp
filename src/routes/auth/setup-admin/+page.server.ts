import { fail, redirect } from "@sveltejs/kit";
import { count } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { users } from "$lib/server/db/schemas/authentication";
import { hashPassword } from "$lib/server/auth/password";
import {
  createSession,
  generateSessionToken,
  setSessionTokenCookie,
} from "$lib/server/auth/session";

export const load: PageServerLoad = async () => {
  const [{ totalUsers }] = await db.select({ totalUsers: count() }).from(users);
  if (totalUsers > 0) {
    throw redirect(303, "/auth/login");
  }
  return {};
};

export const actions: Actions = {
  default: async ({ request, cookies, getClientAddress }) => {
    const formData = await request.formData();
    const fullName = String(formData.get("fullName") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");

    if (!fullName || fullName.length < 2) {
      return fail(400, { error: "Please enter a valid full name." });
    }

    if (!email || !email.includes("@")) {
      return fail(400, { error: "Please enter a valid email address." });
    }

    if (!password || password.length < 8) {
      return fail(400, { error: "Password must be at least 8 characters long." });
    }

    if (password !== confirmPassword) {
      return fail(400, { error: "Passwords do not match." });
    }

    // Safety check that this is truly the first user
    const [{ totalUsers }] = await db.select({ totalUsers: count() }).from(users);
    if (totalUsers > 0) {
      return fail(400, { error: "A system administrator account has already been initialized." });
    }

    const passwordHash = await hashPassword(password);

    const [adminUser] = await db
      .insert(users)
      .values({
        email,
        fullName,
        passwordHash,
        isSystemAdmin: true,
        status: "ACTIVE",
        lastLoginAt: new Date(),
      })
      .returning();

    // Create session & log in
    const token = generateSessionToken();
    const session = await createSession(token, adminUser.id, {
      ipAddress: getClientAddress(),
      userAgent: request.headers.get("user-agent"),
    });

    setSessionTokenCookie(cookies, token, session.expiresAt);

    throw redirect(303, "/org/new");
  },
};
