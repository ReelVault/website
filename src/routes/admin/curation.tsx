import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { curationSearchValidator } from "@/types/search-params";

const CurationPage = lazyRouteComponent(() => import("@/pages/admin/curation/curation-page"));

export const Route = createFileRoute("/admin/curation")({
	validateSearch: curationSearchValidator,
	component: CurationPage,
});
