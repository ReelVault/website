import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { collectionOrderItemFields } from "@/client/utils/fields";
import { metadataKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource, mockRouter } from "@/test-utils/test-harness";

/**
 * The collection editor: a failed refetch of the title order keeps the cached
 * rows (and the page's local order state) instead of swapping in an error.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, render, waitFor } = await import("@testing-library/react");

await mockRouter({ useParams: () => ({ id: "col-1" }) });

let itemsFail = false;
let multiPage = false;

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
		list: (query?: FakeMetadataQuery) => {
			requests.push({ ...query });
			if (itemsFail) return Promise.reject(new Error("offline"));
			if (multiPage) {
				const TOTAL = 550;
				const PAGE_LIMIT = 100;
				const page = query?.page ?? 1;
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
			}

			return Promise.resolve({
				data: [{ id: "title-1", title: "Ordered Film", type: "movie", releaseDate: "2020-01-01", images: [] }],
				total: 1,
				page: 1,
				limit: 100,
				totalPages: 1,
			});
		},
	},
});

const COLLECTION = { id: "col-1", name: "Evening", sortMode: "manual" };

await mock.module("@/client/hooks/use-admin-collections", () => ({
	useAdminCollections: () => ({
		updateCollection: () => Promise.resolve(),
		updateCollectionOrder: () => Promise.resolve(),
		isUpdating: false,
		isUpdatingOrder: false,
	}),
	useAdminCollection: () => ({
		data: COLLECTION,
		isLoading: false,
		isError: false,
		error: null,
		refetch: () => Promise.resolve(),
	}),
}));

await mock.module("@/pages/admin/collections/$id/sections/collection-editor-header", () => ({
	CollectionEditorHeader: () => null,
}));

await mock.module("@/pages/admin/collections/$id/sections/collection-providers-card", () => ({
	CollectionProvidersCard: () => null,
}));

await mock.module("@/pages/admin/collections/$id/sections/collection-sort-card", () => ({
	CollectionSortCard: () => null,
}));

const { default: AdminCollectionEditorPage } = await import("@/pages/admin/collections/$id/page");
const { fetchCollectionOrderItems } = await import("@/pages/admin/collections/$id/collection-order-items");

afterEach(() => {
	itemsFail = false;
	multiPage = false;
	requests.length = 0;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("collection manual-order items", () => {
	// The editor saves the list it reads back as the manual order, so it must
	// read every item: a truncated first page must never pose as the whole
	// collection.
	test("read past 500 items instead of saving a truncated first page as the whole order", async () => {
		multiPage = true;
		const result = await fetchCollectionOrderItems("collection-1", "releaseDate", "asc");

		expect(result.data).toHaveLength(550);
		expect(result.data.at(-1)?.id).toBe("item-550");
		expect(result.total).toBe(550);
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

describe("collection editor order", () => {
	test("a failed order refetch with cached data keeps the order rows", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = render(
			<QueryClientProvider client={client}>
				<AdminCollectionEditorPage />
			</QueryClientProvider>,
		);

		await waitFor(() => expect(view.getByText("Ordered Film")).toBeTruthy());

		itemsFail = true;
		await act(async () => {
			await client.invalidateQueries({ queryKey: metadataKeys.collectionOrderAll("col-1") });
		});

		expect(view.getByText("Ordered Film")).toBeTruthy();
		expect(view.queryByText("Could not fetch collection titles. Try again.")).toBeNull();
	});
});
