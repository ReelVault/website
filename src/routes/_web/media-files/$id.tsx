import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { mediaFilesPageSearchValidator } from "@/types/search-params";

const MediaFilesPage = lazyRouteComponent(() => import("@/pages/web/media-files/media-files-page"));

export const Route = createFileRoute("/_web/media-files/$id")({
	component: MediaFilesPage,
	validateSearch: mediaFilesPageSearchValidator,
});
