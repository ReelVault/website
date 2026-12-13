import { describe, expect, mock, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

const detailsCalls: Array<{ id: string; query: unknown }> = [];

interface FakePersonQuery {
	page?: number;
	limit?: number;
	personIds?: string;
	sortBy?: string;
	sortOrder?: string;
	fields?: string;
	include?: string[];
}

const PERSON_TOTAL = 150;
const PERSON_LIMIT = 100;
const personRequests: FakePersonQuery[] = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		metadata: {
			getById: (_metadataId: string, query: unknown) => {
				detailsCalls.push({ id: "", query });

				return Promise.resolve({});
			},
			getAll: (query?: FakePersonQuery) => {
				const page = query?.page ?? 1;
				personRequests.push({ ...query });
				const start = (page - 1) * PERSON_LIMIT;
				const count = Math.max(0, Math.min(PERSON_LIMIT, PERSON_TOTAL - start));

				return Promise.resolve({
					page,
					limit: PERSON_LIMIT,
					total: PERSON_TOTAL,
					totalPages: Math.ceil(PERSON_TOTAL / PERSON_LIMIT),
					hasMore: start + count < PERSON_TOTAL,
					data: Array.from({ length: count }, (_, index) => ({ id: `title-${start + index + 1}` })),
				});
			},
		},
	},
}));

const { detailsMetadataQueryOptions, metadataPersonQueryOptions } = await import("@/client/hooks/use-metadata-queries");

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

	test("the person filmography reads past the limit instead of truncating at 100 titles", async () => {
		personRequests.length = 0;
		const options = metadataPersonQueryOptions("person-1");
		const page = (await options.queryFn?.({ client, queryKey: options.queryKey, signal: signal(), meta: undefined })) as {
			data: Array<{ id: string }>;
		};

		expect(page.data).toHaveLength(PERSON_TOTAL);
		expect(page.data.at(-1)?.id).toBe("title-150");
		expect(personRequests.map((request) => request.page)).toEqual([1, 2]);
		expect(personRequests.map((request) => request.limit)).toEqual([100, 100]);
		for (const request of personRequests) {
			expect(request.personIds).toBe("person-1");
			expect(request.sortBy).toBe("releaseDate");
			expect(request.sortOrder).toBe("desc");
		}
	});
});
