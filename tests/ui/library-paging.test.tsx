import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type {
	CursorPaginatedResponse,
	CursorPaginationQuery,
	FieldsQuery,
	MetadataFilters,
	MetadataSorting,
	MetadataWithRelation,
	SelectFields,
} from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * A library larger than five pages must keep loading from the server envelope's
 * `totalPages`. The mock supplies the required `hasMore` as `page < totalPages`,
 * so continuation has to walk all seven pages.
 */
ensureDom();

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { useLibraryMetadataInfinite } = await import("@/client/hooks/use-library-metadata");

const LIMIT = 40;
const TOTAL_PAGES = 7; // 280 titles — the old client cap stopped at page 5 (200).
const requestedPages: number[] = [];
const originalGetAll = reelvault.metadata.getAll.bind(reelvault.metadata);

function envelopeFor<F extends string>(
	query: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting,
): CursorPaginatedResponse<SelectFields<MetadataWithRelation, F>> {
	const page = query.page ?? 1;
	requestedPages.push(page);

	return {
		page,
		limit: LIMIT,
		total: LIMIT * TOTAL_PAGES,
		totalPages: TOTAL_PAGES,
		hasMore: page < TOTAL_PAGES,
		data: Array.from({ length: LIMIT }, (_, index) => ({
			id: `title-${page}-${index}`,
			type: "movie",
			title: `Title ${page}-${index}`,
		})) as Array<SelectFields<MetadataWithRelation, F>>,
	};
}

reelvault.metadata.getAll = <F extends string>(query?: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting) =>
	Promise.resolve(envelopeFor(query ?? {}));

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

afterEach(() => {
	cleanup();
	requestedPages.length = 0;
});

afterAll(() => {
	reelvault.metadata.getAll = originalGetAll;
	unregisterDom();
});

describe("library infinite paging", () => {
	test("loads every server page past the old five-page / 200-item cap", async () => {
		const { result } = renderHook(() => useLibraryMetadataInfinite("library-1", "movie", { limit: LIMIT }), { wrapper });

		await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
		expect(requestedPages).toEqual([1]);
		expect(result.current.hasNextPage).toBe(true);

		for (let page = 2; page <= TOTAL_PAGES; page += 1) {
			await act(async () => {
				await result.current.fetchNextPage();
			});
			await waitFor(() => expect(result.current.data?.pages).toHaveLength(page));
		}

		expect(requestedPages).toEqual([1, 2, 3, 4, 5, 6, 7]);
		expect(result.current.data?.pages.flatMap((loaded) => loaded.data)).toHaveLength(LIMIT * TOTAL_PAGES);
		expect(result.current.hasNextPage).toBe(false);
	});
});
