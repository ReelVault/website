import { beforeEach, describe, expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

const discoverCalls: unknown[] = [];
let recommendations: unknown[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		discover: {
			listRecommendations: (query: unknown) => {
				discoverCalls.push(["recommendations", query]);

				return Promise.resolve({ data: recommendations });
			},
			listTrending: (query: unknown) => {
				discoverCalls.push(["trending", query]);

				return Promise.resolve({ data: [{ id: "trending-1" }] });
			},
			listRecentlyAdded: (query: unknown) => {
				discoverCalls.push(["recently-added", query]);

				return Promise.resolve({ data: [] });
			},
		},
	},
}));

const { discoveryHeroQueryOptions, discoveryShelfQueryOptions } = await import("@/client/hooks/use-discovery");

const client = new QueryClient();
const signal = () => new AbortController().signal;

async function run(options: { queryFn?: unknown; queryKey: readonly unknown[] }): Promise<unknown> {
	const queryFn = options.queryFn as (context: object) => Promise<unknown>;

	return await queryFn({ client, queryKey: options.queryKey, signal: signal(), meta: undefined });
}

const CARD_FIELDS =
	"id,type,title,releaseDate,rating,genres.id,genres.name,images.imageType,images.data.id,images.data.updatedAt,latestMediaCreatedAt,newContent";
const HERO_FIELDS =
	"id,type,title,overview,releaseDate,rating,genres.id,genres.name,collections.id,images.imageType,images.data.id,images.data.updatedAt,latestMediaCreatedAt,newContent";

beforeEach(() => {
	discoverCalls.length = 0;
	recommendations = [];
});

describe("discover shelves", () => {
	test("a shelf sends one request and its cards carry no overview", async () => {
		await run(discoveryShelfQueryOptions("recommendedMovies"));

		expect(discoverCalls).toEqual([
			["recommendations", { limit: 12, fields: CARD_FIELDS, include: ["images", "genres", "rating"], type: "movie" }],
		]);
	});

	test("the recommendations shelf asks for the reasons and no other shelf does", async () => {
		await run(discoveryShelfQueryOptions("recommendations"));
		await run(discoveryShelfQueryOptions("trending"));

		expect(discoverCalls).toEqual([
			["recommendations", { limit: 12, fields: CARD_FIELDS, include: ["reasons", "images", "genres", "rating"] }],
			["trending", { limit: 12, fields: CARD_FIELDS, include: ["images", "genres", "rating"] }],
		]);
	});

	test("every shelf has its own cache entry, so one slow list never holds back another", () => {
		const keys = (
			["recommendations", "recommendedMovies", "recommendedShows", "trending", "recentlyAddedMovies", "recentlyAddedShows"] as const
		).map((shelf) => JSON.stringify(discoveryShelfQueryOptions(shelf).queryKey));

		expect(new Set(keys).size).toBe(6);
	});
});

describe("dashboard hero", () => {
	test("reads five recommended slides with the overview and nothing else", async () => {
		recommendations = [{ id: "recommended-1" }];

		const slides = await run(discoveryHeroQueryOptions());

		expect(slides).toEqual([{ id: "recommended-1" }]);
		expect(discoverCalls).toEqual([["recommendations", { limit: 5, fields: HERO_FIELDS, include: ["images", "genres", "rating"] }]]);
	});

	test("falls back to the trending titles for a profile without recommendations", async () => {
		const slides = await run(discoveryHeroQueryOptions());

		expect(slides).toEqual([{ id: "trending-1" }]);
		expect(discoverCalls).toEqual([
			["recommendations", { limit: 5, fields: HERO_FIELDS, include: ["images", "genres", "rating"] }],
			["trending", { limit: 5, fields: HERO_FIELDS, include: ["images", "genres", "rating"] }],
		]);
	});
});
