import type { AdminUser } from "@reelvault/sdk/common";

import { m } from "@/paraglide/messages";

export type UserRole = AdminUser["role"];

/** Role facts and the label of the action that switches them — not authorization decisions. */
export const ROLE_LABELS: Record<UserRole, () => string> = {
	admin: m.admin_users_role_admin,
	user: m.admin_users_role_user,
};

export const ROLE_TOGGLE_LABELS: Record<UserRole, () => string> = {
	admin: m.admin_users_revoke_admin,
	user: m.admin_users_grant_admin,
};

export const NEXT_ROLE: Record<UserRole, UserRole> = {
	admin: "user",
	user: "admin",
};
