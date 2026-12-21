import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminMediaFileReidentifyPage = lazyRouteComponent(() => import("@/pages/admin/media/$id/reidentify-page"));

export const Route = createFileRoute("/admin/media/$id_/reidentify")({
	component: AdminMediaFileReidentifyPage,
});
