import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { QueryClient } from "@tanstack/react-query";

import { libraryListFields } from "@/client/utils/fields";

/**
 * The typed library list must not stop at the server's default page limit:
 * with 150 libraries the options return every row in two `limit: 100`
 * requests, each carrying the type and the list fields.
 */

const TOTAL = 150;
const LIMIT = 100;
const requests: Array<{ page?: number; limit?: number; type?: string; fields?: string }> = [];

interface FakeLibraryQuery {
	page?: number;
	limit?: number;
	type?: string;
	fields?: string;
}

function librariesPage(query: FakeLibraryQuery) {
	const page = query.page ?? 1;
	requests.push({ page: query.page, limit: query.limit, type: query.type, fields: query.fields });
	const start = (page - 1) * LIMIT;
	const count = Math.max(0, Math.min(LIMIT, TOTAL - start));

	return Promise.resolve({
		page,
		limit: LIMIT,
		total: TOTAL,
		totalPages: Math.ceil(TOTAL / LIMIT),
		hasMore: start + count < TOTAL,
		data: Array.from({ length: count }, (_, index) => ({
			id: `lib-${start + index + 1}`,
			name: `Library ${start + index + 1}`,
			type: "movies" as const,
		})),
	});
}

await mock.module("@/client/client", () => ({
	reelvault: {
		libraries: {
			list: (query?: FakeLibraryQuery) => librariesPage(query ?? {}),
		},
	},
}));

const { librariesQueryOptions } = await import("@/client/library-queries");

beforeEach(() => {
	requests.length = 0;
});
afterAll(() => {
	mock.restore();
});

describe("librariesQueryOptions", () => {
	test("reads past the server default limit with type and fields on every request", async () => {
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		const result = await queryClient.query(librariesQueryOptions("movies"));

		expect(result.data).toHaveLength(TOTAL);
		expect(result.data.at(-1)?.id).toBe("lib-150");
		expect(requests.map((request) => request.page)).toEqual([1, 2]);
		expect(requests.map((request) => request.limit)).toEqual([100, 100]);
		expect(requests.map((request) => request.type)).toEqual(["movies", "movies"]);
		for (const request of requests) {
			expect(request.fields).toEqual(libraryListFields);
		}
	});
});
