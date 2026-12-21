import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const MarkerCreatePage = lazyRouteComponent(() => import("@/pages/admin/markers/marker-create-page"));

export const Route = createFileRoute("/admin/markers/new")({
	component: MarkerCreatePage,
});
