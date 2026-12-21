import type { AuthProfile, AuthUser, Permission, SetupState } from "@reelvault/sdk";

import { authErrorKind } from "@/utils/auth-error-state";

export type AuthOutcomeKind = "ok" | "login" | "profiles" | "expired" | "denied" | "network";

export interface AuthRedirect {
	to: "/auth/login" | "/auth/profiles" | "/dashboard";
	search?: { reason: "session_expired" };
}

export interface AuthOutcome {
	kind: AuthOutcomeKind;
	redirect?: AuthRedirect;
}

export interface AuthOutcomeInput {
	setup?: SetupState | null;
	me?: { user: AuthUser | null; profile: AuthProfile | null } | null;
	permissions?: readonly Permission[] | null;
	error?: unknown;
	requireProfile?: boolean;
	requireAdmin?: boolean;
}

/**
 * The single authorization decision for protected routes. Both the router
 * guard (`beforeLoad`, which turns `redirect` outcomes into router redirects
 * before anything renders) and the layout guards (which render the matching
 * screen for live cache changes) consume this — never a local re-derivation.
 *
 * Precedence preserves the settled semantics both call sites agreed on:
 * 1. A setup `next` of login/setup is the settled signed-out answer (plain
 *    login) and wins over any `/me` failure underneath it — a 401 there is
 *    not an expired session.
 * 2. A failed read classifies once: expired (login with the reason), denied
 *    (settled refusal), everything else network (server unreachable, never a
 *    password form). An error wins over identity data fetched before it.
 * 3. Identity: no user is plain login; a user without a profile is profile
 *    selection when a profile is required.
 * 4. Admin: only a *loaded* permission list can deny — callers with a
 *    pending permissions read gate on loading instead of passing `null`.
 *    The server's permission list is the only input (no role string).
 *
 * Absent slices (`setup`/`me`/`permissions` undefined or null) mean "not
 * loaded by this caller", not "signed out": they decide nothing on their own.
 */
export function resolveAuthOutcome(input: AuthOutcomeInput): AuthOutcome {
	if (input.setup?.next === "login" || input.setup?.next === "setup") {
		return { kind: "login", redirect: { to: "/auth/login" } };
	}

	if (input.error !== undefined && input.error !== null) {
		const kind = authErrorKind(input.error);
		if (kind === "expired") {
			return { kind: "expired", redirect: { to: "/auth/login", search: { reason: "session_expired" } } };
		}
		if (kind === "denied") return { kind: "denied" };

		return { kind: "network" };
	}

	if (input.me) {
		if (!input.me.user) {
			return { kind: "login", redirect: { to: "/auth/login" } };
		}
		if (input.requireProfile && !input.me.profile) {
			return { kind: "profiles", redirect: { to: "/auth/profiles" } };
		}
	}

	if (input.requireAdmin && input.permissions && !input.permissions.includes("admin.access")) {
		return { kind: "denied", redirect: { to: "/dashboard" } };
	}

	return { kind: "ok" };
}
