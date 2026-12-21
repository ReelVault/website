import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { parsePageParam } from "@/routes/-search-params";
import { parseMetadataMinMatchScore, parseMetadataStartsWith, parseMetadataYear } from "@/types/search-params";

const AdminMetadataPage = lazyRouteComponent(() => import("@/pages/admin/metadata/metadata-page"));

interface AdminMetadataSearch {
	q?: string;
	page?: number;
	filter?: string;
	type?: string;
	sort?: string;
	yearFrom?: number;
	yearTo?: number;
	minMatchScore?: number;
	startsWith?: string;
	status?: string;
}

function adminMetadataSearchValidator(search: Record<string, unknown>): AdminMetadataSearch {
	return {
		q: typeof search.q === "string" ? search.q : undefined,
		page: parsePageParam(search.page, { pageSize: 20 }),
		filter: typeof search.filter === "string" ? search.filter : undefined,
		type: typeof search.type === "string" ? search.type : undefined,
		sort: typeof search.sort === "string" ? search.sort : undefined,
		yearFrom: parseMetadataYear(search.yearFrom),
		yearTo: parseMetadataYear(search.yearTo),
		minMatchScore: parseMetadataMinMatchScore(search.minMatchScore),
		startsWith: parseMetadataStartsWith(search.startsWith),
		status: typeof search.status === "string" && search.status !== "" ? search.status : undefined,
	};
}

export const Route = createFileRoute("/admin/metadata/")({
	validateSearch: adminMetadataSearchValidator,
	// No loaderDeps: the prefetch covers the first entry only (built from the
	// validated URL search via the page's own params builder, so the mounted
	// query reuses this response instead of firing a second list call); later
	// search changes are fetched by the mounted page query.
	loader: ({ context: { queryClient }, location }) => {
		detach(async () => {
			const [{ adminMetadataQueryOptions }, { adminMetadataParamsFromSearch }] = await Promise.all([
				import("@/client/hooks/use-admin-metadata"),
				import("@/pages/admin/metadata/_components/metadata-filter-bar.utils"),
			]);
			const params = adminMetadataParamsFromSearch(adminMetadataSearchValidator(location.search));

			await queryClient.query(
				adminMetadataQueryOptions({
					page: params.page,
					pageSize: 20,
					search: params.searchText,
					hasMediaFiles: params.hasMediaFiles,
					lowConfidence: params.isLowConfidence ? true : undefined,
					missingTranslation: params.isMissingTranslation ? true : undefined,
					type: params.typeFilter,
					sort: params.sort,
					...params.browse,
				}),
			);
		});
	},
	component: AdminMetadataPage,
});
