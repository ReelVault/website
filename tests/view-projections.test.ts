import { describe, expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

const discoverCalls: unknown[] = [];
const detailsCalls: Array<{ id: string; query: unknown }> = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		discover: {
			getDiscoverView: (query: unknown) => {
				discoverCalls.push(query);

				return Promise.resolve({});
			},
		},
		metadata: {
			getDetailsView: (id: string, query: unknown) => {
				detailsCalls.push({ id, query });

				return Promise.resolve({});
			},
		},
	},
}));

const { discoveryQueryOptions } = await import("../src/client/hooks/use-discovery");
const { detailsViewQueryOptions } = await import("../src/client/hooks/use-metadata-queries");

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

	test("details-view requests the details fields plus the cast image key, without lazy sections", async () => {
		const options = detailsViewQueryOptions("title-1");
		await options.queryFn?.({ client, queryKey: options.queryKey, signal: signal(), meta: undefined });

		expect(detailsCalls).toEqual([
			{
				id: "title-1",
				query: {
					fields:
						"id,type,title,originalTitle,overview,releaseDate,genres.id,genres.name,collections.id,collections.name,companies.id,companies.name,companies.imageId,cast.role,cast.character,cast.sortOrder,cast.data.id,cast.data.name,cast.data.imageId,crew.job,crew.data.id,crew.data.name,images.imageType,images.data.id,images.data.updatedAt,rating,keywords.id,keywords.name,providers.id,providers.name,providers.externalId,cast.data.updatedAt",
					include: ["mediaFiles", "seasons", "userState", "smartPlay"],
				},
			},
		]);
	});
});
