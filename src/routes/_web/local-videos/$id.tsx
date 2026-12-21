import { createFileRoute } from "@tanstack/react-router";

import { librariesQueryOptions, libraryDetailQueryOptions } from "@/client/library-queries";
import { detach } from "@/lib/detach";
import { lazyRouteComponent } from "@/lib/lazy-route-component";
import { cachedLibraryDefaults, validateLibrarySearch } from "@/routes/-library-search";

const LocalVideosLibraryPage = lazyRouteComponent(() => import("@/pages/web/_libraries/local-videos/local-videos-by-id-page"));

export const Route = createFileRoute("/_web/local-videos/$id")({
	// No loaderDeps: the prefetch covers the first entry only, built from the
	// URL search the page starts from (re-validated here — this route declares
	// no validateSearch of its own); later search changes are fetched by the
	// mounted page query.
	loader: ({ context: { queryClient }, params: { id }, location }) => {
		// The grid options module comes with the page chunk; loading it here would
		// put it in the eager graph for a prefetch that is fire-and-forget anyway.
		detach(async () => {
			const [{ libraryMetadataInfiniteQueryOptions }, { libraryFiltersFromSearch }] = await Promise.all([
				import("@/client/hooks/use-library-metadata"),
				import("@/pages/web/_libraries/components/use-library-logic"),
			]);

			// Grid page 1 is the visible content — prefetch it into the infinite
			// query's cache entry so the grid renders instantly on mount, under
			// the filters the URL actually carries (not the defaults).
			await Promise.all([
				queryClient.infiniteQuery(
					libraryMetadataInfiniteQueryOptions(id, "movie", {
						filters: libraryFiltersFromSearch(validateLibrarySearch(location.search), "movie", cachedLibraryDefaults(queryClient)),
					}),
				),
				queryClient.query(libraryDetailQueryOptions(id)),
				queryClient.query(librariesQueryOptions("local_videos")),
			]);
		});
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { id } = Route.useParams();

	return <LocalVideosLibraryPage id={id} />;
}
