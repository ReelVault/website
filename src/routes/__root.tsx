import type { SetupState } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, redirect } from "@tanstack/react-router";

import { announcementQueryOptions, setupQueryOptions, viewerScopeForPath, warmViewer } from "@/client/hooks/use-viewer";
import { TanStackDevtools } from "@/components/dev/tanstack-devtools";
import { NotFoundScreen } from "@/components/router/not-found-screen";
import { RouteErrorScreen } from "@/components/router/route-error-screen";
import { RouteProgressBar } from "@/components/router/route-progress-bar";
import { detach } from "@/lib/detach";
import { withTimeout } from "@/lib/with-timeout";
import { RootLayout } from "@/pages/root-layout";

export interface RouterContext {
	queryClient: QueryClient;
}

/**
 * Setup routing reads the setup entry (plus the announcement, so the banner
 * never pops in after paint — except on the player, which never waits for it).
 * The server's `next` is authoritative: a cached "setup complete" flag in the
 * browser could hide a first run that happened in another tab or session.
 */
export async function ensureSetupComplete(queryClient: QueryClient, includeAnnouncement = true): Promise<void> {
	let setup: SetupState;

	try {
		if (includeAnnouncement) {
			[setup] = await withTimeout(
				Promise.all([queryClient.query(setupQueryOptions()), queryClient.query(announcementQueryOptions())]),
				10_000,
				"setup",
			);
		} else {
			setup = await withTimeout(queryClient.query(setupQueryOptions()), 10_000, "setup");
		}
	} catch {
		// No authoritative answer: offline, a timeout or a failed request must not
		// block the shell. The failed query stays in the shared cache so
		// RequireAuth/OfflineBanner can show the connection state and retry.
		return;
	}

	if (setup.next === "setup") {
		redirect({ to: "/setup", replace: true, throw: true });
	}
}

export const Route = createRootRouteWithContext<RouterContext>()({
	beforeLoad: async ({ context, location }) => {
		if (location.pathname === "/setup") return;

		// Warm the viewer's slice entries outside the navigation await; the
		// shell's hooks and every route guard join these same entries. The
		// scope carries the route skip rules: no session probe on signed-out
		// pages, no navigation on the player, no access reads on auth screens.
		detach(async () => {
			try {
				await warmViewer(context.queryClient, viewerScopeForPath(location.pathname));
			} catch {
				// Warm-up only: a failed entry stays cached for useQuery and the guards.
				return;
			}
		});

		// Setup routing reads the setup entry (plus the announcement, so the banner
		// never pops in after paint — except on the player, which never waits for it).
		await ensureSetupComplete(context.queryClient, !location.pathname.startsWith("/player/"));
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
