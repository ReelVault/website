import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const LibraryCreatePage = lazyRouteComponent(() => import("@/pages/admin/libraries/library-create-page"));

export const Route = createFileRoute("/admin/libraries/new")({
	component: LibraryCreatePage,
});
