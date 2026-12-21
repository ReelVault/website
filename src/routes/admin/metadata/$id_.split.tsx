import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminMetadataSplitPage = lazyRouteComponent(() => import("@/pages/admin/metadata/$id/split-page"));

export const Route = createFileRoute("/admin/metadata/$id_/split")({
	component: AdminMetadataSplitPage,
});
