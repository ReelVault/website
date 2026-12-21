import { createFileRoute } from "@tanstack/react-router";

import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { coerceSearchBoolean } from "@/types/search-params";

const SubtitleDetailPage = lazyRouteComponent(() => import("@/pages/admin/subtitles/subtitle-detail-page"));

interface SubtitleDetailSearch {
	edit?: boolean;
}

export const Route = createFileRoute("/admin/subtitles/$id")({
	validateSearch: (search: Record<string, unknown>): SubtitleDetailSearch => {
		const edit = coerceSearchBoolean(search.edit);

		return { edit: edit === true ? true : undefined };
	},
	component: SubtitleDetailPage,
});
