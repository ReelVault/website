import type { RecommendationReason } from "@reelvault/sdk";
import { type QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { type DiscoverCardMetadata, type DiscoverMetadata, discoverCardFields, discoverHeroFields } from "../utils/fields";
import { discoveryKeys } from "../utils/query-keys";
import { seedMetadataStatesForIds } from "./metadata-state";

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

const card = { limit: SHELF_LIMIT, fields: discoverCardFields } as const;

const SHELF_FETCHERS: Record<DiscoverShelf, () => Promise<ShelfResult>> = {
	recommendations: async () => {
		const result = await reelvault.discover.listRecommendations({ ...card, include: "reasons" });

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
		// The discover contract carries no `state` yet, so the shelf queues its ids in the
		// shared state batch and seeds the per-card caches (see metadata-state.ts).
		queryFn: async ({ client }) => {
			const result = await SHELF_FETCHERS[shelf]();

			seedMetadataStatesForIds(
				client,
				result.items.map((item) => item.id),
			);

			return result;
		},
		staleTime: STALE_MS,
	});

export function useDiscoveryShelf(shelf: DiscoverShelf, options?: { enabled?: boolean }) {
	return useQuery({ ...discoveryShelfQueryOptions(shelf), enabled: options?.enabled ?? true });
}

/**
 * The few slides of the dashboard hero: the top recommendations, or the trending titles while the profile has
 * none. Only these slides carry the overview, so the shelves stay light.
 */
async function fetchHeroSlides(client: QueryClient): Promise<DiscoverMetadata[]> {
	const list = { limit: HERO_SLIDES, fields: discoverHeroFields } as const;
	const recommended = await reelvault.discover.listRecommendations(list);
	const slides = recommended.data.length > 0 ? recommended.data : (await reelvault.discover.listTrending(list)).data;

	seedMetadataStatesForIds(
		client,
		slides.map((slide) => slide.id),
	);

	return slides;
}

export const discoveryHeroQueryOptions = () =>
	queryOptions({
		queryKey: discoveryKeys.hero(),
		queryFn: async ({ client }) => await fetchHeroSlides(client),
		staleTime: STALE_MS,
	});

export function useDiscoveryHero() {
	return useQuery(discoveryHeroQueryOptions());
}
