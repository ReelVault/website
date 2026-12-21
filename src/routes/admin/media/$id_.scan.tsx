import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminMediaFileScanPage = lazyRouteComponent(() => import("@/pages/admin/media/$id/scan-page"));

export const Route = createFileRoute("/admin/media/$id_/scan")({
	component: AdminMediaFileScanPage,
});
