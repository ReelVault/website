import { describe, expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

const discoverCalls: unknown[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		discover: {
			getDiscoverView: (query: unknown) => {
				discoverCalls.push(query);

				return Promise.resolve({});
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

		expect(discoverCalls).toEqual([
			{
				limit: 12,
				fields:
					"id,type,title,overview,releaseDate,rating,genres.id,genres.name,collections.id,images.imageType,images.data.id,images.data.updatedAt,latestMediaCreatedAt,newContent",
			},
		]);
	});
});
