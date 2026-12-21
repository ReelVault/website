import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminMetadataMergePage = lazyRouteComponent(() => import("@/pages/admin/metadata/$id/merge-page"));

export const Route = createFileRoute("/admin/metadata/$id_/merge")({
	component: AdminMetadataMergePage,
});
