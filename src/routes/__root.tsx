import type { BootstrapResponse } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, redirect } from "@tanstack/react-router";
import { viewerQueryOptions } from "@/client/hooks/use-viewer";
import { TanStackDevtools } from "@/components/dev/tanstack-devtools";
import { NotFoundScreen } from "@/components/router/not-found-screen";
import { RouteErrorScreen } from "@/components/router/route-error-screen";
import { RouteProgressBar } from "@/components/router/route-progress-bar";
import { withTimeout } from "@/lib/with-timeout";
import { RootLayout } from "@/pages/root-layout";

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
