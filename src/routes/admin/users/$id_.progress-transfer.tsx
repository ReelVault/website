import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const ProgressTransferPage = lazyRouteComponent(() => import("@/pages/admin/users/$id/progress-transfer-page"));

export const Route = createFileRoute("/admin/users/$id_/progress-transfer")({
	component: ProgressTransferPage,
});
