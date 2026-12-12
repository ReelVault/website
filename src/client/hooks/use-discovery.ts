import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { discoverFields } from "../utils/fields";
import { discoveryKeys } from "../utils/query-keys";

const DISCOVER_LIMIT = 12;

/** The lists of the discovery page and the dashboard, fetched in parallel from their own resources. */
async function fetchDiscovery() {
	const list = { limit: DISCOVER_LIMIT, fields: discoverFields } as const;
	const [recommendations, recommendedMovies, recommendedShows, trending, recentlyAddedMovies, recentlyAddedShows] = await Promise.all([
		reelvault.discover.listRecommendations({ ...list, include: "reasons" }),
		reelvault.discover.listRecommendations({ ...list, type: "movie" }),
		reelvault.discover.listRecommendations({ ...list, type: "tv_show" }),
		reelvault.discover.listTrending(list),
		reelvault.discover.listRecentlyAdded({ ...list, type: "movie" }),
		reelvault.discover.listRecentlyAdded({ ...list, type: "tv_show" }),
	]);

	return {
		recommendations: recommendations.data,
		recommendationReasons: recommendations.reasons,
		recommendedMovies: recommendedMovies.data,
		recommendedShows: recommendedShows.data,
		trending: trending.data,
		recentlyAddedMovies: recentlyAddedMovies.data,
		recentlyAddedShows: recentlyAddedShows.data,
	};
}

export const discoveryQueryOptions = () =>
	queryOptions({
		queryKey: discoveryKeys.view(),
		queryFn: fetchDiscovery,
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
