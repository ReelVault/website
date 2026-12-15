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

const { discoveryDashboardRecommendationsQueryOptions, discoveryHeroQueryOptions, discoveryShelfQueryOptions } = await import(
	"@/client/hooks/use-discovery"
);

const signal = () => new AbortController().signal;

async function run(
	options: { queryFn?: unknown; queryKey: readonly unknown[] },
	client: QueryClient = new QueryClient(),
): Promise<unknown> {
	const queryFn = options.queryFn as (context: object) => Promise<unknown>;

	return await queryFn({ client, queryKey: options.queryKey, signal: signal(), meta: undefined });
}

const CARD_FIELDS =
	"id,type,title,releaseDate,rating,genres.id,genres.name,images.imageType,images.data.id,images.data.updatedAt,newContent";
const HERO_FIELDS =
	"id,type,title,overview,releaseDate,rating,genres.id,genres.name,images.imageType,images.data.id,images.data.updatedAt,newContent";

beforeEach(() => {
	discoverCalls.length = 0;
	recommendations = [];
});

describe("discover shelves", () => {
	test("a shelf sends one request and its cards carry no overview", async () => {
		await run(discoveryShelfQueryOptions("recommendedMovies"));

		expect(discoverCalls).toEqual([
			[
				"recommendations",
				{ limit: 12, fields: CARD_FIELDS, include: ["state", "images", "genres", "rating"], imageTypes: "poster", type: "movie" },
			],
		]);
	});

	test("the discovery recommendations shelf asks for the reasons with card fields only and no other shelf does", async () => {
		await run(discoveryShelfQueryOptions("recommendations"));
		await run(discoveryShelfQueryOptions("trending"));

		expect(discoverCalls).toEqual([
			[
				"recommendations",
				{ limit: 12, fields: CARD_FIELDS, include: ["reasons", "state", "images", "genres", "rating"], imageTypes: "poster" },
			],
			["trending", { limit: 12, fields: CARD_FIELDS, include: ["state", "images", "genres", "rating"], imageTypes: "poster" }],
		]);
	});

	test("the dashboard hero and shelf read one shared request, separate from the discovery shelf", async () => {
		recommendations = [{ id: "recommended-1" }];
		const client = new QueryClient();

		await run(discoveryHeroQueryOptions(), client);
		const shelf = (await client.query(discoveryDashboardRecommendationsQueryOptions())) as { items: unknown[] };

		expect(shelf.items).toEqual([{ id: "recommended-1" }]);
		expect(discoverCalls).toEqual([
			[
				"recommendations",
				{
					limit: 12,
					fields: HERO_FIELDS,
					include: ["reasons", "state", "images", "genres", "rating"],
					imageTypes: "poster,backdrop",
				},
			],
		]);

		// The discovery page shelf keeps its own key and card-fields request.
		await client.query(discoveryShelfQueryOptions("recommendations"));

		expect(discoverCalls).toEqual([
			[
				"recommendations",
				{
					limit: 12,
					fields: HERO_FIELDS,
					include: ["reasons", "state", "images", "genres", "rating"],
					imageTypes: "poster,backdrop",
				},
			],
			[
				"recommendations",
				{ limit: 12, fields: CARD_FIELDS, include: ["reasons", "state", "images", "genres", "rating"], imageTypes: "poster" },
			],
		]);
	});

	test("every shelf has its own cache entry, so one slow list never holds back another", () => {
		const keys = (
			["recommendations", "recommendedMovies", "recommendedShows", "trending", "recentlyAddedMovies", "recentlyAddedShows"] as const
		).map((shelf) => JSON.stringify(discoveryShelfQueryOptions(shelf).queryKey));
		const dashboardKey = JSON.stringify(discoveryDashboardRecommendationsQueryOptions().queryKey);
		const heroKey = JSON.stringify(discoveryHeroQueryOptions().queryKey);

		expect(new Set([...keys, dashboardKey, heroKey]).size).toBe(8);
		expect(dashboardKey).toContain('"shelf"');
	});
});

describe("dashboard hero", () => {
	test("takes the first five slides of the shared recommendations list", async () => {
		recommendations = ["1", "2", "3", "4", "5", "6", "7"].map((id) => ({ id: `recommended-${id}` }));

		const slides = await run(discoveryHeroQueryOptions());

		expect(slides).toEqual(["1", "2", "3", "4", "5"].map((id) => ({ id: `recommended-${id}` })));
		expect(discoverCalls).toEqual([
			[
				"recommendations",
				{
					limit: 12,
					fields: HERO_FIELDS,
					include: ["reasons", "state", "images", "genres", "rating"],
					imageTypes: "poster,backdrop",
				},
			],
		]);
	});

	test("falls back to the trending titles for a profile without recommendations", async () => {
		const slides = await run(discoveryHeroQueryOptions());

		expect(slides).toEqual([{ id: "trending-1" }]);
		expect(discoverCalls).toEqual([
			[
				"recommendations",
				{
					limit: 12,
					fields: HERO_FIELDS,
					include: ["reasons", "state", "images", "genres", "rating"],
					imageTypes: "poster,backdrop",
				},
			],
			["trending", { limit: 5, fields: HERO_FIELDS, include: ["state", "images", "genres", "rating"], imageTypes: "poster,backdrop" }],
		]);
	});
});
