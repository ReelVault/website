import type { AuthProfile, AuthUser, Permission, SetupState } from "@reelvault/sdk";
import { isRedirect, redirect } from "@tanstack/react-router";

import { createViewerLoader, type ViewerScope } from "@/client/hooks/use-viewer";
import { withTimeout } from "@/lib/with-timeout";
import { type AuthOutcome, resolveAuthOutcome } from "@/utils/auth-outcome";
import { safeInternalPath } from "@/utils/safe-link";

import type { RouterContext } from "./__root";

/** Upper bound for each viewer read in the route guard, so a stuck request ends in the retryable error screen. */
const AUTH_GUARD_READ_TIMEOUT_MS = 10_000;

export interface EnsureAuthenticatedOptions {
	requireProfile?: boolean;
	requireAdmin?: boolean;
}

/**
 * Applies one resolved outcome as a router redirect (or rethrows the read
 * failure so the route error boundary renders it). The `redirect` search
 * param is the caller's location, validated to an internal path; the
 * outcome itself never invents one.
 */
function applyOutcome(outcome: AuthOutcome, redirectTarget: string | undefined, error?: unknown): never {
	const withRedirect = redirectTarget === undefined ? {} : { search: { redirect: redirectTarget } };

	switch (outcome.kind) {
		case "login":
			redirect({ to: "/auth/login", ...withRedirect, replace: true, throw: true });
			break;
		case "profiles":
			redirect({ to: "/auth/profiles", ...withRedirect, replace: true, throw: true });
			break;
		case "expired":
			redirect({
				to: "/auth/login",
				search: { reason: "session_expired", ...(redirectTarget === undefined ? {} : { redirect: redirectTarget }) },
				replace: true,
				throw: true,
			});
			break;
		case "denied":
			if (outcome.redirect?.to === "/dashboard") {
				redirect({ to: "/dashboard", replace: true, throw: true });
			}
			break;
		case "network":
		case "ok":
			break;
		default:
			break;
	}

	throw error instanceof Error ? error : new Error(`Auth outcome "${outcome.kind}" has no redirect or failure to throw`, { cause: error });
}

/**
 * Router-level auth guard: resolves the slices the layout renders before
 * paint (identity always; permissions/navigation for the shell layouts via
 * "full", permissions only for the player via "permissions") before the
 * route renders, so protected deep links redirect instead of flashing a
 * loading screen — and, for admin, before the admin chunk is fetched.
 * `RequireAuth`/`RequireAdmin` in the layouts stay as live fallbacks for
 * in-app session changes; both render the same `resolveAuthOutcome` verdict
 * instead of re-deciding.
 *
 * Reads run in the order the decision needs them (setup, then identity,
 * then access) so a settled signed-out answer never pays for `/me`, and a
 * failed later read surfaces as the outcome's expired/network/denied
 * verdict rather than a fresh classification here.
 */
export async function ensureAuthenticated(
	context: RouterContext,
	accessContext: "full" | "permissions" | "none" = "full",
	locationHref?: string,
	options: EnsureAuthenticatedOptions = {},
): Promise<void> {
	const requireProfile = options.requireProfile ?? true;
	const requireAdmin = options.requireAdmin ?? false;
	// A cold deep link to a protected route must survive the sign-in round
	// trip: carry the requested location as `redirect` (validated to an
	// internal path) so login/profile selection returns the visitor there
	// instead of the dashboard. No location (unit callers) keeps the plain
	// redirect shape.
	const redirectTarget = safeInternalPath(locationHref);

	let setup: SetupState | undefined;
	let me: { user: AuthUser | null; profile: AuthProfile | null } | undefined;
	let permissions: readonly Permission[] | undefined;
	let scope: ViewerScope = "none";
	if (accessContext === "full") scope = "full";
	else if (accessContext === "permissions") scope = "permissions";
	const loader = createViewerLoader(context.queryClient, { scope });

	try {
		setup = await withTimeout(loader.loadSetup(), AUTH_GUARD_READ_TIMEOUT_MS, "auth guard setup");

		const setupOutcome = resolveAuthOutcome({ setup, requireProfile, requireAdmin });
		if (setupOutcome.kind === "login") applyOutcome(setupOutcome, redirectTarget);

		me = (await withTimeout(loader.loadIdentity(), AUTH_GUARD_READ_TIMEOUT_MS, "auth guard identity")) ?? undefined;

		const identityOutcome = resolveAuthOutcome({ setup, me, requireProfile, requireAdmin });
		if (identityOutcome.kind !== "ok") applyOutcome(identityOutcome, redirectTarget);

		const access = await withTimeout(loader.loadAccess(), AUTH_GUARD_READ_TIMEOUT_MS, "auth guard access");
		permissions = access?.permissions.permissions;

		const outcome = resolveAuthOutcome({ setup, me, permissions, requireProfile, requireAdmin });
		if (outcome.kind !== "ok") applyOutcome(outcome, redirectTarget);
	} catch (error) {
		if (isRedirect(error)) throw error;

		// Only an expired session belongs on the login page, where the translated
		// notice explains why. A 403 is a settled refusal (the route error
		// boundary shows the no-access screen) and a timeout/5xx is a server
		// problem — neither must bounce a signed-in user to a password form.
		const outcome = resolveAuthOutcome({ setup, me, permissions, error, requireProfile, requireAdmin });
		if (outcome.kind === "expired") applyOutcome(outcome, redirectTarget, error);

		throw error;
	}
}
