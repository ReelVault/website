import { describe, expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

const discoverCalls: unknown[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		discover: {
			listRecommendations: (query: unknown) => {
				discoverCalls.push(["recommendations", query]);

				return Promise.resolve({ data: [] });
			},
			listTrending: (query: unknown) => {
				discoverCalls.push(["trending", query]);

				return Promise.resolve({ data: [] });
			},
			listRecentlyAdded: (query: unknown) => {
				discoverCalls.push(["recently-added", query]);

				return Promise.resolve({ data: [] });
			},
		},
	},
}));

const { discoveryQueryOptions } = await import("@/client/hooks/use-discovery");

const client = new QueryClient();
const signal = () => new AbortController().signal;

describe("composite view projections", () => {
	test("discover requests only the fields its cards and hero render", async () => {
		const options = discoveryQueryOptions();
		await options.queryFn?.({ client, queryKey: options.queryKey, signal: signal(), meta: undefined });

		const fields =
			"id,type,title,overview,releaseDate,rating,genres.id,genres.name,collections.id,images.imageType,images.data.id,images.data.updatedAt,latestMediaCreatedAt,newContent";
		expect(discoverCalls).toEqual([
			["recommendations", { limit: 12, fields, include: "reasons" }],
			["recommendations", { limit: 12, fields, type: "movie" }],
			["recommendations", { limit: 12, fields, type: "tv_show" }],
			["trending", { limit: 12, fields }],
			["recently-added", { limit: 12, fields, type: "movie" }],
			["recently-added", { limit: 12, fields, type: "tv_show" }],
		]);
	});
});
