import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const AdminPluginDetailPage = lazyRouteComponent(() => import("@/pages/admin/plugins/by-id/plugins-by-id-page"));

// zod-free validateSearch — see src/routes/admin/plugins/index.tsx. The tab value
// is validated against the known tabs and plugin tab ids in the page.
function adminPluginDetailSearchValidator(search: Record<string, unknown>): { tab?: string } {
	return { tab: typeof search.tab === "string" && search.tab !== "" ? search.tab : undefined };
}

export const Route = createFileRoute("/admin/plugins/$id")({
	validateSearch: adminPluginDetailSearchValidator,
	component: AdminPluginDetailPage,
});
