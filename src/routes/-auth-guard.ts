import type { BootstrapResponse } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { isRedirect, redirect } from "@tanstack/react-router";
import { viewerQueryOptions } from "@/client/hooks/use-viewer";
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

		// Bootstrap is public, but a rejected request is still a settled answer.
		// A timeout/5xx is a server problem and must not silently bounce a user
		// with a valid session to the login page.
		if (error instanceof ReelVaultError && (error.status === 401 || error.status === 403)) {
			redirect({ to: "/auth/login", replace: true, throw: true });
		}

		throw error;
	}
}
