import { describe, expect, it } from "bun:test";

import { emptyPagination, fetchAllPages } from "@/client/utils/query-helpers";

describe("query helpers", () => {
	it("emptyPagination keeps the requested limit", () => {
		expect(emptyPagination(50)).toEqual({ total: 0, page: 1, limit: 50, totalPages: 0 });
	});

	it("fetchAllPages reads to totalPages and merges every page", async () => {
		const requested: number[] = [];
		const fetchPage = (page: number) => {
			requested.push(page);

			return Promise.resolve({
				page,
				limit: 2,
				total: 5,
				totalPages: 3,
				hasMore: page < 3,
				data: [`row-${page}-a`, `row-${page}-b`].slice(0, page === 3 ? 1 : 2),
			});
		};

		const result = await fetchAllPages(fetchPage);

		expect(requested).toEqual([1, 2, 3]);
		expect(result.data).toEqual(["row-1-a", "row-1-b", "row-2-a", "row-2-b", "row-3-a"]);
		expect(result.total).toBe(5);
	});

	it("fetchAllPages returns a single-page envelope untouched", async () => {
		const requested: number[] = [];
		const envelope = { page: 1, limit: 100, total: 1, totalPages: 1, hasMore: false, data: ["only"] };

		const result = await fetchAllPages((page) => {
			requested.push(page);

			return Promise.resolve(envelope);
		});

		expect(requested).toEqual([1]);
		expect(result).toBe(envelope);
	});
});
