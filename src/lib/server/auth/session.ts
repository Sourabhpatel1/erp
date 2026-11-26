import { createHash, randomBytes } from "node:crypto";
import { eq, and, isNull } from "drizzle-orm";
import type { Cookies } from "@sveltejs/kit";
import { db } from "../db";
import { sessions, users, type Session, type User } from "../db/schemas/authentication";
import { organizations, type Organization } from "../db/schemas/organizations";
import { organizationMembers, type OrganizationMember } from "../db/schemas/authentication";

export const SESSION_COOKIE_NAME = "erp_session";
const SESSION_LIFETIME_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const SESSION_REFRESH_THRESHOLD_MS = 1000 * 60 * 60 * 24 * 15; // 15 days

export function generateSessionToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  token: string,
  userId: string,
  metadata?: { ipAddress?: string | null; userAgent?: string | null; activeOrganizationId?: string | null },
): Promise<Session> {
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);

  const [session] = await db
    .insert(sessions)
    .values({
      userId,
      tokenHash,
      ipAddress: metadata?.ipAddress ?? null,
      userAgent: metadata?.userAgent ?? null,
      activeOrganizationId: metadata?.activeOrganizationId ?? null,
      expiresAt,
    })
    .returning();

  return session;
}

export interface SessionValidationResult {
  session: Session;
  user: User;
  activeOrg: Organization | null;
  orgMember: OrganizationMember | null;
}

export async function validateSessionToken(
  token: string,
): Promise<SessionValidationResult | null> {
  const tokenHash = hashToken(token);

  const rows = await db
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
      ),
    )
    .limit(1);

  if (rows.length === 0) {
    return null;
  }

  const { session, user } = rows[0];

  // If user is suspended or deactivated, reject session
  if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
    await invalidateSession(session.id);
    return null;
  }

  // Check if session is expired
  if (Date.now() >= session.expiresAt.getTime()) {
    await db.delete(sessions).where(eq(sessions.id, session.id));
    return null;
  }

  // Sliding window session refresh if halfway through lifetime
  if (Date.now() >= session.expiresAt.getTime() - SESSION_REFRESH_THRESHOLD_MS) {
    session.expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    await db
      .update(sessions)
      .set({ expiresAt: session.expiresAt })
      .where(eq(sessions.id, session.id));
  }

  // Resolve active organization context if present
  let activeOrg: Organization | null = null;
  let orgMember: OrganizationMember | null = null;

  if (session.activeOrganizationId) {
    const orgs = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, session.activeOrganizationId))
      .limit(1);

    if (orgs.length > 0) {
      activeOrg = orgs[0];

      // Query membership
      const members = await db
        .select()
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, activeOrg.id),
            eq(organizationMembers.userId, user.id),
            eq(organizationMembers.isActive, true),
          ),
        )
        .limit(1);

      if (members.length > 0) {
        orgMember = members[0];
      } else if (!user.isSystemAdmin) {
        // User is not an active member and not a system admin, detach active org
        activeOrg = null;
        await db
          .update(sessions)
          .set({ activeOrganizationId: null })
          .where(eq(sessions.id, session.id));
      }
    }
  }

  return { session, user, activeOrg, orgMember };
}

export async function invalidateSession(sessionId: string): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(eq(sessions.id, sessionId));
}

export async function switchSessionOrganization(
  sessionId: string,
  organizationId: string | null,
): Promise<void> {
  await db
    .update(sessions)
    .set({ activeOrganizationId: organizationId })
    .where(eq(sessions.id, sessionId));
}

export function setSessionTokenCookie(
  cookies: Cookies,
  token: string,
  expiresAt: Date,
): void {
  cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });
}

export function deleteSessionTokenCookie(cookies: Cookies): void {
  cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
}
