import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const PasswordChangePage = lazyRouteComponent(() => import("@/pages/admin/users/$id/password-change-page"));

export const Route = createFileRoute("/admin/users/$id_/password")({
	component: PasswordChangePage,
});
