import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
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
	return (
		<Suspense fallback={null}>
			<AdminLayout>
				<Outlet />
			</AdminLayout>
		</Suspense>
	);
}
