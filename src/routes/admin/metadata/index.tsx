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
	loader: ({ context: { queryClient } }) => {
		detach(async () => {
			const { adminMetadataQueryOptions } = await import("@/client/hooks/use-admin-metadata");

			// The page defaults to the "recent" sort; prefetch that exact key so the
			// mounted query reuses this response instead of firing a second list call.
			await queryClient.query(adminMetadataQueryOptions({ page: 1, pageSize: 20, search: "", sort: "recent" }));
		});
	},
	component: AdminMetadataPage,
});
