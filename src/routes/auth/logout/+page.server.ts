import { redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import {
  deleteSessionTokenCookie,
  invalidateSession,
} from "$lib/server/auth/session";

export const load: PageServerLoad = async ({ cookies, locals }) => {
  if (locals.session) {
    await invalidateSession(locals.session.id);
  }
  deleteSessionTokenCookie(cookies);
  throw redirect(303, "/auth/login");
};

export const actions: Actions = {
  default: async ({ cookies, locals }) => {
    if (locals.session) {
      await invalidateSession(locals.session.id);
    }
    deleteSessionTokenCookie(cookies);
    throw redirect(303, "/auth/login");
  },
};
