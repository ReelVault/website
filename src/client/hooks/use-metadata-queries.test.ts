import { afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

const detailsCalls: Array<{ id: string; query: unknown }> = [];

interface FakePersonQuery {
	page?: number;
	limit?: number;
	personIds?: string;
	castIds?: string;
	collectionIds?: string;
	sortBy?: string;
	sortOrder?: string;
	fields?: string;
	include?: string[];
	imageTypes?: string;
}

const PERSON_TOTAL = 150;
const PERSON_LIMIT = 100;
const personRequests: FakePersonQuery[] = [];
const similarCalls: Array<{ metadataId: string; query: FakePersonQuery }> = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		metadata: {
			get: (_metadataId: string, query: unknown) => {
				detailsCalls.push({ id: "", query });

				return Promise.resolve({});
			},
			listSimilar: (metadataId: string, query?: FakePersonQuery) => {
				similarCalls.push({ metadataId, query: query ?? {} });

				return Promise.resolve({ data: [], total: 0, page: 1, limit: 0, totalPages: 0, hasMore: false });
			},
			list: (query?: FakePersonQuery) => {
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

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const {
	detailsMetadataQueryOptions,
	metadataCollectionQueryOptions,
	metadataPersonQueryOptions,
	metadataPopularQueryOptions,
	useMetadataRelated,
	useMetadataSimilarByActor,
} = await import("@/client/hooks/use-metadata-queries");
const { metadataCardFields } = await import("@/client/utils/fields");

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);
}

const client = new QueryClient();
const signal = () => new AbortController().signal;

describe("details hero query", () => {
	test("requests the header fields with state and actions included, without the cast list", async () => {
		const options = detailsMetadataQueryOptions("title-1");
		await options.queryFn?.({ client, queryKey: options.queryKey, signal: signal(), meta: undefined });

		expect(detailsCalls).toEqual([
			{
				id: "",
				query: {
					fields:
						"id,type,title,originalTitle,overview,releaseDate,genres.id,genres.name,collections.id,collections.name,companies.id,companies.name,companies.imageId,crew.job,crew.data.id,crew.data.name,images.imageType,images.data.id,images.data.updatedAt,rating,keywords.id,keywords.name,providers.id,providers.name,providers.externalId",
					include: ["state", "actions", "images", "genres", "collections", "companies", "crew", "keywords", "rating", "externalIds"],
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
			expect(request.imageTypes).toBe("poster");
		}
	});

	test("collection items read past the limit instead of truncating at 100 titles", async () => {
		personRequests.length = 0;
		const options = metadataCollectionQueryOptions("collection-1");
		const page = (await options.queryFn?.({ client, queryKey: options.queryKey, signal: signal(), meta: undefined })) as {
			data: Array<{ id: string }>;
		};

		expect(page.data).toHaveLength(PERSON_TOTAL);
		expect(page.data.at(-1)?.id).toBe("title-150");
		expect(personRequests.map((request) => request.page)).toEqual([1, 2]);
		expect(personRequests.map((request) => request.limit)).toEqual([100, 100]);
		for (const request of personRequests) {
			expect(request.collectionIds).toBe("collection-1");
			expect(request.imageTypes).toBe("poster,backdrop");
		}
	});

	test("popular shelf cards ask for posters only with the shared card includes", async () => {
		personRequests.length = 0;
		const options = metadataPopularQueryOptions(10);
		await options.queryFn?.({ client, queryKey: options.queryKey, signal: signal(), meta: undefined });

		expect(personRequests).toHaveLength(1);
		expect(personRequests[0]).toMatchObject({
			imageTypes: "poster",
			include: ["state", "images", "genres", "rating"],
		});
	});

	test("related titles ask the server for posters only", async () => {
		similarCalls.length = 0;
		const { result } = renderHook(() => useMetadataRelated("title-1"), { wrapper });

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(similarCalls).toEqual([{ metadataId: "title-1", query: { fields: metadataCardFields, imageTypes: "poster" } }]);
	});

	test("more-by-actor reads past the limit instead of truncating at 100 titles", async () => {
		personRequests.length = 0;
		const { result } = renderHook(() => useMetadataSimilarByActor("actor-1"), { wrapper });

		await waitFor(() => expect(result.current.data?.data).toHaveLength(PERSON_TOTAL));
		expect(result.current.data?.data.at(-1)?.id).toBe("title-150");
		expect(personRequests.map((request) => request.page)).toEqual([1, 2]);
		expect(personRequests.map((request) => request.limit)).toEqual([100, 100]);
		for (const request of personRequests) {
			expect(request.castIds).toBe("actor-1");
			expect(request.sortBy).toBe("castOrder");
			expect(request.sortOrder).toBe("asc");
			expect(request.imageTypes).toBe("poster");
		}
	});

	test("more-by-actor without an actor stays disabled and sends no request", async () => {
		personRequests.length = 0;
		const { result } = renderHook(() => useMetadataSimilarByActor(undefined), { wrapper });

		await waitFor(() => expect(result.current.fetchStatus).toBe("idle"));
		expect(result.current.data).toBeUndefined();
		expect(personRequests).toEqual([]);
	});
});
