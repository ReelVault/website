import { isRedirect, redirect } from "@tanstack/react-router";
import { currentProfileQueryOptions } from "@/client/hooks/use-current-profile";
import { navigationQueryOptions, permissionsQueryOptions, setupQueryOptions } from "@/client/hooks/use-viewer";
import { authErrorKind } from "@/utils/auth-error-state";
import { safeInternalPath } from "@/utils/safe-link";
import type { RouterContext } from "./__root";

/**
 * Router-level auth guard: resolves only the slices the layout renders before
 * paint (identity always; permissions/navigation for the shell layouts via
 * "full", permissions only for the player via "permissions") before the route
 * renders, so protected deep links redirect instead of flashing a loading
 * screen. `RequireAuth` in the layouts stays as a live fallback for in-app
 * session invalidation (it only sees cache updates after render, which is
 * fine there).
 *
 * The setup read comes first, inside the same try: `next` login/setup is the
 * settled signed-out answer (plain login redirect, as the old composite
 * viewer's early return produced), while a 401 from a later read with
 * `next` profiles/app is an expired session (login with the reason). Both
 * distinctions are observable in the redirect target and must not merge.
 */
export async function ensureAuthenticated(
	context: RouterContext,
	accessContext: "full" | "permissions" | "none" = "full",
	locationHref?: string,
): Promise<void> {
	// A cold deep link to a protected route must survive the sign-in round
	// trip: carry the requested location as `redirect` (validated to an
	// internal path) so login/profile selection returns the visitor there
	// instead of the dashboard. No location (unit callers) keeps the plain
	// redirect shape.
	const redirectTarget = safeInternalPath(locationHref);
	const loginSearch = redirectTarget === undefined ? undefined : { redirect: redirectTarget };

	try {
		const setup = await context.queryClient.query(setupQueryOptions());

		if (setup.next === "setup" || setup.next === "login") {
			redirect({ to: "/auth/login", ...(loginSearch ? { search: loginSearch } : {}), replace: true, throw: true });
		}

		const me = await context.queryClient.query(currentProfileQueryOptions());

		if (!me.user) {
			redirect({ to: "/auth/login", ...(loginSearch ? { search: loginSearch } : {}), replace: true, throw: true });
		} else if (!me.profile) {
			redirect({
				to: "/auth/profiles",
				...(redirectTarget === undefined ? {} : { search: { redirect: redirectTarget } }),
				replace: true,
				throw: true,
			});
		}

		if (accessContext === "full") {
			await Promise.all([context.queryClient.query(permissionsQueryOptions()), context.queryClient.query(navigationQueryOptions())]);
		} else if (accessContext === "permissions") {
			await context.queryClient.query(permissionsQueryOptions());
		}
	} catch (error) {
		if (isRedirect(error)) throw error;

		const kind = authErrorKind(error);
		// Only an expired session belongs on the login page, where the translated
		// notice explains why. A 403 is a settled refusal (the route error
		// boundary shows the no-access screen) and a timeout/5xx is a server
		// problem — neither must bounce a signed-in user to a password form.
		if (kind === "expired") {
			redirect({
				to: "/auth/login",
				search: { reason: "session_expired", ...(redirectTarget === undefined ? {} : { redirect: redirectTarget }) },
				replace: true,
				throw: true,
			});
		}

		throw error;
	}
}
