import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminMediaReassignPage = lazyRouteComponent(() => import("@/pages/admin/media/$id/reassign-page"));

export const Route = createFileRoute("/admin/media/$id_/reassign")({
	component: AdminMediaReassignPage,
});
