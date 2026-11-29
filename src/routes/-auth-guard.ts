import type { BootstrapResponse } from "@reelvault/sdk";
import { isRedirect, redirect } from "@tanstack/react-router";
import { viewerQueryOptions } from "@/client/hooks/use-viewer";
import { authErrorKind } from "@/utils/auth-error-state";
import type { RouterContext } from "./__root";

/**
 * Router-level auth guard: resolves the shared bootstrap query (one request
 * max) *before* the route renders, so protected deep links redirect instead of
 * flashing a loading screen. `RequireAuth` in the layouts stays as a live
 * fallback for in-app session invalidation (it only sees cache updates after
 * render, which is fine there).
 */
export async function ensureAuthenticated(context: RouterContext): Promise<void> {
	try {
		const viewer: BootstrapResponse = await context.queryClient.query(viewerQueryOptions());
		const session = viewer.session;

		if (!session?.user) {
			redirect({ to: "/auth/login", replace: true, throw: true });
		} else if (!session.profile) {
			redirect({ to: "/auth/profiles", replace: true, throw: true });
		}
	} catch (error) {
		if (isRedirect(error)) throw error;

		const kind = authErrorKind(error);
		// Only an expired session belongs on the login page, where the translated
		// notice explains why. A 403 is a settled refusal (the route error
		// boundary shows the no-access screen) and a timeout/5xx is a server
		// problem — neither must bounce a signed-in user to a password form.
		if (kind === "expired") {
			redirect({ to: "/auth/login", search: { reason: "session_expired" }, replace: true, throw: true });
		}

		throw error;
	}
}
