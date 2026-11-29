import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { discoverFields } from "../utils/fields";
import { discoveryKeys } from "../utils/query-keys";

export const discoveryQueryOptions = () =>
	queryOptions({
		queryKey: discoveryKeys.view(),
		// All six sections stay in one shared request: the dashboard and the
		// discovery page read different subsets of the same cached payload.
		queryFn: () => reelvault.discover.getDiscoverView({ limit: 12, fields: discoverFields }),
		staleTime: 60_000,
	});

export function useDiscovery() {
	const discoverQuery = useQuery(discoveryQueryOptions());
	const discoverView = discoverQuery.data;
	const discoveryItems = discoverView
		? [
				...discoverView.recommendations,
				...discoverView.recommendedMovies,
				...discoverView.recommendedShows,
				...discoverView.trending,
				...discoverView.recentlyAddedMovies,
				...discoverView.recentlyAddedShows,
			]
		: [];

	return {
		discoverQuery,
		discoverView,
		discoveryItems,
	};
}
