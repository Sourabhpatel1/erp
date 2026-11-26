import type {
	User,
	Session,
	OrganizationMember,
} from "$lib/server/db/schemas/authentication";
import type { Organization } from "$lib/server/db/schemas/organizations";

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			user: User | null;
			session: Session | null;
			org: Organization | null;
			member: OrganizationMember | null;
			isSystemAdmin: boolean;
			isOrgAdmin: boolean;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
