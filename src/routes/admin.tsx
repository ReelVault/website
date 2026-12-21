import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Suspense } from "react";

import { RouteLayoutSkeleton } from "@/components/router/route-layout-skeleton";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { useSpatialNavigation } from "@/lib/use-spatial-navigation";

import { ensureAuthenticated } from "./-auth-guard";

const AdminLayout = lazyRouteComponent(() => import("@/pages/admin/admin-layout"));

export const Route = createFileRoute("/admin")({
	// Resolve auth/profile/permissions before rendering: a non-admin deep link
	// is bounced to the dashboard before the admin chunk is fetched, instead
	// of downloading the layout only for `RequireAdmin` to reject it. The
	// layout's `RequireAdmin` remains as the live check for a demotion that
	// happens while the admin area is open.
	beforeLoad: ({ context, location }) => ensureAuthenticated(context, "full", location.href, { requireProfile: true, requireAdmin: true }),
	component: Layout,
});

function Layout() {
	// TV remotes also drive the admin panel (D-pad); desktop/mobile no-op.
	useSpatialNavigation();

	return (
		<Suspense fallback={<RouteLayoutSkeleton />}>
			<AdminLayout>
				<Outlet />
			</AdminLayout>
		</Suspense>
	);
}
