import type { RecommendationReason } from "@reelvault/sdk";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import {
	type DiscoverCardMetadata,
	type DiscoverMetadata,
	discoverHeroFields,
	metadataCardFields,
	metadataCardQuery,
} from "../utils/fields";
import { discoveryKeys } from "../utils/query-keys";

const SHELF_LIMIT = 12;
const HERO_SLIDES = 5;
const STALE_MS = 60_000;

export type DiscoverShelf =
	| "recommendations"
	| "recommendedMovies"
	| "recommendedShows"
	| "trending"
	| "recentlyAddedMovies"
	| "recentlyAddedShows";

interface ShelfResult {
	items: DiscoverCardMetadata[];
	reasons: RecommendationReason[] | undefined;
}

// The discover rows are core by default: a card asks for its poster, genres, rating and profile state.
const card = { limit: SHELF_LIMIT, fields: metadataCardFields, ...metadataCardQuery } as const;

// The dashboard hero draws the backdrop and its shared response also feeds the shelf cards' posters.
const HERO_IMAGE_TYPES = "poster,backdrop" as const;

interface RecommendationsResult {
	items: DiscoverMetadata[];
	reasons: RecommendationReason[] | undefined;
}

/** The dashboard hero and shelf read one list: hero fields (superset of the card fields) plus reasons. */
async function fetchDashboardRecommendations(): Promise<RecommendationsResult> {
	const result = await reelvault.discover.listRecommendations({
		limit: SHELF_LIMIT,
		fields: discoverHeroFields,
		include: ["reasons", ...metadataCardQuery.include],
		imageTypes: HERO_IMAGE_TYPES,
	});

	return { items: result.data, reasons: result.reasons };
}

const SHELF_FETCHERS: Record<DiscoverShelf, () => Promise<ShelfResult>> = {
	recommendations: async () => {
		const result = await reelvault.discover.listRecommendations({ ...card, include: ["reasons", ...metadataCardQuery.include] });

		return { items: result.data, reasons: result.reasons };
	},
	recommendedMovies: async () => ({
		items: (await reelvault.discover.listRecommendations({ ...card, type: "movie" })).data,
		reasons: undefined,
	}),
	recommendedShows: async () => ({
		items: (await reelvault.discover.listRecommendations({ ...card, type: "tv_show" })).data,
		reasons: undefined,
	}),
	trending: async () => ({ items: (await reelvault.discover.listTrending(card)).data, reasons: undefined }),
	recentlyAddedMovies: async () => ({
		items: (await reelvault.discover.listRecentlyAdded({ ...card, type: "movie" })).data,
		reasons: undefined,
	}),
	recentlyAddedShows: async () => ({
		items: (await reelvault.discover.listRecentlyAdded({ ...card, type: "tv_show" })).data,
		reasons: undefined,
	}),
};

/** One discover shelf from its own resource, so a slow list never holds back the others. */
export const discoveryShelfQueryOptions = (shelf: DiscoverShelf) =>
	queryOptions({
		queryKey: discoveryKeys.shelf(shelf),
		queryFn: () => SHELF_FETCHERS[shelf](),
		staleTime: STALE_MS,
	});

export function useDiscoveryShelf(shelf: DiscoverShelf, options?: { enabled?: boolean }) {
	return useQuery({ ...discoveryShelfQueryOptions(shelf), enabled: options?.enabled ?? true });
}

/**
 * The dashboard's own recommendations list, separate from the discovery page shelf of the same endpoint:
 * the discovery shelf keeps the light card projection, while the dashboard reads hero fields once for
 * both its hero slides and its shelf. The key sits under the shelf prefix, so the usual `discoveryKeys.all`
 * invalidations (realtime, profile switch) reach it exactly like the discovery shelf key.
 */
export const discoveryDashboardRecommendationsQueryOptions = () =>
	queryOptions({
		queryKey: discoveryKeys.shelf("dashboardRecommendations"),
		queryFn: fetchDashboardRecommendations,
		staleTime: STALE_MS,
	});

export function useDiscoveryDashboardRecommendations() {
	return useQuery(discoveryDashboardRecommendationsQueryOptions());
}

/**
 * The few slides of the dashboard hero: the first slides of the shared dashboard recommendations list
 * (the server serves a ranked prefix, so its top five are the same titles), or the trending titles while
 * the profile has none.
 */
export const discoveryHeroQueryOptions = () =>
	queryOptions({
		queryKey: discoveryKeys.hero(),
		queryFn: async ({ client }): Promise<DiscoverMetadata[]> => {
			const recommended = await client.query(discoveryDashboardRecommendationsQueryOptions());

			if (recommended.items.length > 0) return recommended.items.slice(0, HERO_SLIDES);

			const trending = await reelvault.discover.listTrending({
				limit: HERO_SLIDES,
				fields: discoverHeroFields,
				include: metadataCardQuery.include,
				imageTypes: HERO_IMAGE_TYPES,
			});

			return trending.data;
		},
		staleTime: STALE_MS,
	});

export function useDiscoveryHero() {
	return useQuery(discoveryHeroQueryOptions());
}
