import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";

const MarkerEditPage = lazyRouteComponent(() => import("@/pages/admin/markers/marker-edit-page"));

interface MarkerEditSearch {
	file?: string;
}

export const Route = createFileRoute("/admin/markers/$id")({
	validateSearch: (search: Record<string, unknown>): MarkerEditSearch => ({
		file: typeof search.file === "string" && search.file !== "" ? search.file : undefined,
	}),
	component: MarkerEditPage,
});
