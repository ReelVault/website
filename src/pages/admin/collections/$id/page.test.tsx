import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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

await mockClientResource({
	metadata: {
		getAll: () =>
			itemsFail
				? Promise.reject(new Error("offline"))
				: Promise.resolve({
						data: [{ id: "title-1", title: "Ordered Film", type: "movie", releaseDate: "2020-01-01", images: [] }],
						total: 1,
						page: 1,
						limit: 100,
						totalPages: 1,
					}),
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

afterEach(() => {
	itemsFail = false;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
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
