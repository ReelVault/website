import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminDerivativesPage = lazyRouteComponent(() => import("@/pages/admin/derivatives/derivatives-page"));

export const Route = createFileRoute("/admin/derivatives")({
	component: AdminDerivativesPage,
});
