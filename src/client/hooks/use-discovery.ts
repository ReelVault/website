import type { RecommendationReason } from "@reelvault/sdk";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { type DiscoverCardMetadata, type DiscoverMetadata, discoverCardFields, discoverHeroFields } from "../utils/fields";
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

// The discover rows are core by default: a card asks for the poster and genre fragments.
// The shared DiscoverListInclude union also names values the discover routes refuse (rating).
const CARD_INCLUDES: Array<"genres" | "images"> = ["images", "genres"];
const card = { limit: SHELF_LIMIT, fields: discoverCardFields, include: CARD_INCLUDES } as const;

const SHELF_FETCHERS: Record<DiscoverShelf, () => Promise<ShelfResult>> = {
	recommendations: async () => {
		const result = await reelvault.discover.listRecommendations({ ...card, include: ["reasons", ...CARD_INCLUDES] });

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
		// The discover contract carries no `state` yet; mounted cards join the shared state batch themselves.
		queryFn: () => SHELF_FETCHERS[shelf](),
		staleTime: STALE_MS,
	});

export function useDiscoveryShelf(shelf: DiscoverShelf, options?: { enabled?: boolean }) {
	return useQuery({ ...discoveryShelfQueryOptions(shelf), enabled: options?.enabled ?? true });
}

/**
 * The few slides of the dashboard hero: the top recommendations, or the trending titles while the profile has
 * none. Only these slides carry the overview, so the shelves stay light.
 */
async function fetchHeroSlides(): Promise<DiscoverMetadata[]> {
	const list = { limit: HERO_SLIDES, fields: discoverHeroFields, include: CARD_INCLUDES } as const;
	const recommended = await reelvault.discover.listRecommendations(list);

	return recommended.data.length > 0 ? recommended.data : (await reelvault.discover.listTrending(list)).data;
}

export const discoveryHeroQueryOptions = () =>
	queryOptions({
		queryKey: discoveryKeys.hero(),
		queryFn: () => fetchHeroSlides(),
		staleTime: STALE_MS,
	});

export function useDiscoveryHero() {
	return useQuery(discoveryHeroQueryOptions());
}
