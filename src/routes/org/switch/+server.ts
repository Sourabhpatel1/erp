import { redirect, type RequestHandler } from "@sveltejs/kit";
import { switchSessionOrganization } from "$lib/server/auth/session";

export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.session) {
    throw redirect(303, "/auth/login");
  }

  const orgId = url.searchParams.get("id");
  if (orgId) {
    await switchSessionOrganization(locals.session.id, orgId);
  }

  const redirectTo = url.searchParams.get("redirectTo") || "/";
  throw redirect(303, redirectTo);
};
