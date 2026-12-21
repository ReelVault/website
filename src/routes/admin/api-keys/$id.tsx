import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const ApiKeyEditPage = lazyRouteComponent(() => import("@/pages/admin/api-keys/api-key-edit-page"));

export const Route = createFileRoute("/admin/api-keys/$id")({
	component: ApiKeyEditPage,
});
