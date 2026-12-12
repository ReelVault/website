import type { BootstrapResponse } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, redirect } from "@tanstack/react-router";
import { currentProfileQueryOptions } from "@/client/hooks/use-current-profile";
import { viewerQueryOptions } from "@/client/hooks/use-viewer";
import { TanStackDevtools } from "@/components/dev/tanstack-devtools";
import { NotFoundScreen } from "@/components/router/not-found-screen";
import { RouteErrorScreen } from "@/components/router/route-error-screen";
import { RouteProgressBar } from "@/components/router/route-progress-bar";
import { detach } from "@/lib/detach";
import { withTimeout } from "@/lib/with-timeout";
import { RootLayout } from "@/pages/root-layout";
import { isPublicNoSessionPath } from "@/utils/public-paths";

export interface RouterContext {
	queryClient: QueryClient;
}

/**
 * Setup routing reads the same bootstrap entry as the rest of the shell. The
 * server's `next` is authoritative: a cached "setup complete" flag in the
 * browser could hide a first run that happened in another tab or session.
 */
export async function ensureSetupComplete(queryClient: QueryClient): Promise<void> {
	let viewer: BootstrapResponse;

	try {
		viewer = await withTimeout(queryClient.query(viewerQueryOptions()), 10_000, "bootstrap");
	} catch {
		// No authoritative answer: offline, a timeout or a failed request must not
		// block the shell. The failed query stays in the shared cache so
		// RequireAuth/OfflineBanner can show the connection state and retry.
		return;
	}

	if (viewer.setup.next === "setup") {
		redirect({ to: "/setup", throw: true });
	}
}

export const Route = createRootRouteWithContext<RouterContext>()({
	beforeLoad: async ({ context, location }) => {
		if (location.pathname === "/setup") return;

		// Warm /me in parallel with the authoritative bootstrap below: the
		// shell's useCurrentUser would otherwise start it only after the
		// route load and first render settle, delaying the realtime socket
		// and every profile-gated surface by a serial RTT. React Query
		// dedupes by key, so the mount reuses this fetch. Public no-session
		// paths keep today's guaranteed-401 skip. A failed warm-up (signed
		// out, offline) stays in the shared cache for useQuery to surface.
		if (!isPublicNoSessionPath(location.pathname)) {
			detach(async () => {
				try {
					await context.queryClient.query(currentProfileQueryOptions());
				} catch {
					// Warm-up only: the failed entry stays cached for useQuery.
					return;
				}
			});
		}

		await ensureSetupComplete(context.queryClient);
	},
	component: Layout,
	notFoundComponent: NotFoundScreen,
	errorComponent: RouteErrorScreen,
});

function Layout() {
	return (
		<RootLayout>
			<RouteProgressBar />
			<Outlet />
			<TanStackDevtools />
		</RootLayout>
	);
}
