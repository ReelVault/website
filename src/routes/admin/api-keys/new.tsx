import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const ApiKeyCreatePage = lazyRouteComponent(() => import("@/pages/admin/api-keys/api-key-create-page"));

export const Route = createFileRoute("/admin/api-keys/new")({
	component: ApiKeyCreatePage,
});
