import { afterEach, describe, expect, mock, test } from "bun:test";
import { collectionOrderItemFields } from "@/client/utils/fields";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The manual-order editor saves the list it reads back as the collection's
 * order, so it must read every item: with 550 items a single `limit: 500`
 * page would silently drop the rest and interleave their old positions.
 */

ensureDom();
overwriteGetLocale(() => "en");

const TOTAL = 550;
const PAGE_LIMIT = 100;

interface FakeMetadataQuery {
	page?: number;
	limit?: number;
	collectionIds?: string;
	fields?: string;
	include?: string[];
	sortBy?: string;
	sortOrder?: string;
	hasMediaFiles?: boolean;
}

const requests: FakeMetadataQuery[] = [];

await mockClientResource({
	metadata: {
		getAll: (query?: FakeMetadataQuery) => {
			const page = query?.page ?? 1;
			requests.push({ ...query });
			const start = (page - 1) * PAGE_LIMIT;
			const count = Math.max(0, Math.min(PAGE_LIMIT, TOTAL - start));

			return Promise.resolve({
				page,
				limit: PAGE_LIMIT,
				total: TOTAL,
				totalPages: Math.ceil(TOTAL / PAGE_LIMIT),
				hasMore: start + count < TOTAL,
				data: Array.from({ length: count }, (_, index) => ({ id: `item-${start + index + 1}` })),
			});
		},
	},
});

const { fetchCollectionOrderItems } = await import("@/pages/admin/collections/$id/page");

afterEach(() => {
	requests.length = 0;
});
registerDomSuite(() => mock.restore());

describe("collection manual-order items", () => {
	test("read past 500 items instead of saving a truncated first page as the whole order", async () => {
		const result = await fetchCollectionOrderItems("collection-1", "releaseDate", "asc");

		expect(result.data).toHaveLength(TOTAL);
		expect(result.data.at(-1)?.id).toBe("item-550");
		expect(result.total).toBe(TOTAL);
		expect(requests.map((request) => request.page)).toEqual([1, 2, 3, 4, 5, 6]);
		expect(requests.map((request) => request.limit)).toEqual([100, 100, 100, 100, 100, 100]);
		for (const request of requests) {
			expect(request.collectionIds).toBe("collection-1");
			expect(request.fields).toBe(collectionOrderItemFields);
			expect(request.include).toEqual(["images"]);
			expect(request.hasMediaFiles).toBe(true);
			expect(request.sortBy).toBe("releaseDate");
			expect(request.sortOrder).toBe("asc");
		}
	});
});
