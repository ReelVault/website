import { createFileRoute } from "@tanstack/react-router";

import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { parsePageParam } from "@/routes/-search-params";

const AdminMediaPage = lazyRouteComponent(() => import("@/pages/admin/media/media-page"));

// zod-free validateSearch — see src/routes/player/$id.tsx.
interface AdminMediaSearch {
	q?: string;
	sort?: string;
	page?: number;
	/** Passed by library cards to scope the list to one library. */
	libraryId?: string;
}

function adminMediaSearchValidator(search: Record<string, unknown>): AdminMediaSearch {
	return {
		q: typeof search.q === "string" ? search.q : undefined,
		sort: typeof search.sort === "string" ? search.sort : undefined,
		page: parsePageParam(search.page, { pageSize: 20 }),
		libraryId: typeof search.libraryId === "string" ? search.libraryId : undefined,
	};
}

export const Route = createFileRoute("/admin/media/")({
	validateSearch: adminMediaSearchValidator,
	// No loaderDeps: the prefetch covers the first entry only (built from the
	// validated URL search via the page's own params builder); later search
	// changes are fetched by the mounted page query.
	loader: ({ context: { queryClient }, location }) => {
		detach(async () => {
			const [{ adminMediaFilesQueryOptions }, { adminMediaFilesParamsFromSearch }] = await Promise.all([
				import("@/client/hooks/use-admin-media"),
				import("@/pages/admin/media/components/media-search-sort-bar.utils"),
			]);

			await queryClient.query(adminMediaFilesQueryOptions(adminMediaFilesParamsFromSearch(adminMediaSearchValidator(location.search))));
		});
	},
	component: AdminMediaPage,
});
