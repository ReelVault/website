import type { SetupState } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, redirect } from "@tanstack/react-router";
import { currentProfileQueryOptions } from "@/client/hooks/use-current-profile";
import {
	announcementQueryOptions,
	navigationQueryOptions,
	permissionsQueryOptions,
	serverQueryOptions,
	setupQueryOptions,
} from "@/client/hooks/use-viewer";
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

		// Warm /me in parallel with the authoritative bootstrap below: the
		// shell's useCurrentUser would otherwise start it only after the
		// route load and first render settle, delaying the realtime socket
		// and every profile-gated surface by a serial RTT. React Query
		// dedupes by key, so the mount reuses this fetch. Public no-session
		// paths keep today's guaranteed-401 skip. A failed warm-up (signed
		// out, offline) stays in the shared cache for useQuery to surface.
		if (!isPublicNoSessionPath(location.pathname)) {
			const pathname = location.pathname;
			detach(async () => {
				try {
					const me = await context.queryClient.query(currentProfileQueryOptions());

					if (!me.user) return;
					// Chain the access-context reads off the warmed identity instead of
					// off the public wave: a user is exactly the population for which
					// the viewer would fetch them anyway (setup `next` login/setup
					// means no user). Auth screens render neither slice.
					if (pathname.startsWith("/auth/") || pathname === "/quick-connect") return;

					const chained: Array<Promise<unknown>> = [context.queryClient.query(permissionsQueryOptions())];
					if (!pathname.startsWith("/player/")) chained.push(context.queryClient.query(navigationQueryOptions()));
					await Promise.allSettled(chained);
				} catch {
					// Warm-up only: the failed entry stays cached for useQuery.
					return;
				}
			});
		}

		// Warm the contract entry in parallel (the provider joins it at mount);
		// on the player also warm the announcement without gating playback on it.
		detach(async () => {
			try {
				await context.queryClient.query(serverQueryOptions());
			} catch {
				// Warm-up only: the failed entry stays cached for the provider.
				return;
			}
		});
		if (location.pathname.startsWith("/player/")) {
			detach(async () => {
				try {
					await context.queryClient.query(announcementQueryOptions());
				} catch {
					return;
				}
			});
		}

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
