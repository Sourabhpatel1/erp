import { fail, redirect } from "@sveltejs/kit";
import { eq, desc } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { db } from "$lib/server/db";
import { users } from "$lib/server/db/schemas/authentication";
import type { UserStatus } from "$lib/enums/authentication";
import { hashPassword } from "$lib/server/auth/password";

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user || !locals.isSystemAdmin) {
    throw redirect(303, "/");
  }

  const allUsers = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      username: users.username,
      phoneNumber: users.phoneNumber,
      isSystemAdmin: users.isSystemAdmin,
      status: users.status,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  return {
    users: allUsers,
  };
};

export const actions: Actions = {
  createUser: async ({ request, locals }) => {
    if (!locals.user || !locals.isSystemAdmin) {
      return fail(403, { error: "Only System Administrators can create users." });
    }

    const formData = await request.formData();
    const fullName = String(formData.get("fullName") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");
    const phoneNumber = String(formData.get("phoneNumber") || "").trim() || null;
    const isSystemAdmin = formData.get("isSystemAdmin") === "on";

    if (!fullName || fullName.length < 2) {
      return fail(400, { error: "Full name is required." });
    }

    if (!email || !email.includes("@")) {
      return fail(400, { error: "A valid email address is required." });
    }

    if (!password || password.length < 8) {
      return fail(400, { error: "Password must be at least 8 characters long." });
    }

    // Check email uniqueness
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return fail(400, { error: "A user with this email address already exists." });
    }

    const passwordHash = await hashPassword(password);

    await db.insert(users).values({
      email,
      fullName,
      phoneNumber,
      passwordHash,
      isSystemAdmin,
      status: "ACTIVE",
    });

    return { success: true };
  },

  updateStatus: async ({ request, locals }) => {
    if (!locals.user || !locals.isSystemAdmin) {
      return fail(403, { error: "Unauthorized" });
    }

    const formData = await request.formData();
    const targetUserId = String(formData.get("userId") || "");
    const newStatus = String(formData.get("status") || "") as UserStatus;

    if (!targetUserId || !["ACTIVE", "SUSPENDED", "DEACTIVATED"].includes(newStatus)) {
      return fail(400, { error: "Invalid status update request." });
    }

    // Prevent system admin from deactivating themselves
    if (targetUserId === locals.user.id) {
      return fail(400, { error: "You cannot change your own administrator status." });
    }

    await db
      .update(users)
      .set({ status: newStatus })
      .where(eq(users.id, targetUserId));

    return { success: true };
  },

  updateUser: async ({ request, locals }) => {
    if (!locals.user || !locals.isSystemAdmin) {
      return fail(403, { error: "Only System Administrators can edit users." });
    }

    const formData = await request.formData();
    const userId = String(formData.get("userId") || "").trim();
    const fullName = String(formData.get("fullName") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const phoneNumber = String(formData.get("phoneNumber") || "").trim() || null;
    const isSystemAdmin = formData.get("isSystemAdmin") === "on";
    const newPassword = String(formData.get("password") || "");

    if (!userId) return fail(400, { error: "User ID is required." });
    if (!fullName || fullName.length < 2) return fail(400, { error: "Full name is required." });
    if (!email || !email.includes("@")) return fail(400, { error: "Valid email is required." });
    if (newPassword && newPassword.length < 8) {
      return fail(400, { error: "New password must be at least 8 characters long." });
    }

    const updateValues: Record<string, unknown> = {
      fullName,
      email,
      phoneNumber,
      isSystemAdmin: userId === locals.user.id ? true : isSystemAdmin,
    };
    if (newPassword) {
      updateValues.passwordHash = await hashPassword(newPassword);
    }

    try {
      await db.update(users).set(updateValues).where(eq(users.id, userId));
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update user.";
      return fail(400, { error: message });
    }
  },
};
