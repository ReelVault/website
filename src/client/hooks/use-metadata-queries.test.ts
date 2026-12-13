import { describe, expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

const detailsCalls: Array<{ id: string; query: unknown }> = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		metadata: {
			getById: (_metadataId: string, query: unknown) => {
				detailsCalls.push({ id: "", query });

				return Promise.resolve({});
			},
		},
	},
}));

const { detailsMetadataQueryOptions } = await import("@/client/hooks/use-metadata-queries");

const client = new QueryClient();
const signal = () => new AbortController().signal;

describe("details hero query", () => {
	test("requests the header fields with state included, without the cast list", async () => {
		const options = detailsMetadataQueryOptions("title-1");
		await options.queryFn?.({ client, queryKey: options.queryKey, signal: signal(), meta: undefined });

		expect(detailsCalls).toEqual([
			{
				id: "",
				query: {
					fields:
						"id,type,title,originalTitle,overview,releaseDate,genres.id,genres.name,collections.id,collections.name,companies.id,companies.name,companies.imageId,crew.job,crew.data.id,crew.data.name,images.imageType,images.data.id,images.data.updatedAt,rating,keywords.id,keywords.name,providers.id,providers.name,providers.externalId",
					include: ["state", "images", "genres", "collections", "companies", "crew", "keywords", "rating", "externalIds"],
				},
			},
		]);
	});
});
