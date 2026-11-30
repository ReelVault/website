import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import type {
	CursorPaginationQuery,
	FieldsQuery,
	MetadataFilters,
	MetadataSorting,
	MetadataWithRelation,
	PaginatedResponse,
	SelectFields,
} from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ensureDom, registerDomSuite } from "./register-dom";
import { mockClientResource } from "./test-harness";

/**
 * Page one of the default title sort is fetched without a cursor; every later
 * page must send the `nextCursor` from the previous server envelope. The mock
 * hands out fixed opaque cursors so a numeric page silently sent in their place
 * cannot pass by accident. Views whose sort has no keyset implementation must
 * keep the old numeric page contract.
 *
 * Other test files mock `@/client/client` with partial objects, so this file owns
 * a complete fake of the resources the hook reads before importing the hook.
 */
ensureDom();

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");

const LIMIT = 40;
const TOTAL_PAGES = 7; // 260 titles — the old client cap stopped at page 5 (200).
const TOTAL_ITEMS = LIMIT * (TOTAL_PAGES - 1) + LIMIT / 2;
const PAGE_CURSORS: Array<string | undefined> = [undefined, "cursor-2", "cursor-3", "cursor-4", "cursor-5", "cursor-6", "cursor-7"];
const requests: Array<{ cursor: string | undefined; page: number }> = [];

function envelopeFor<F extends string>(
	query: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting,
): PaginatedResponse<SelectFields<MetadataWithRelation, F>> {
	requests.push({ cursor: query.cursor, page: query.page ?? 1 });
	const index = typeof query.cursor === "string" ? PAGE_CURSORS.indexOf(query.cursor) : (query.page ?? 1) - 1;
	if (index < 0 || index >= TOTAL_PAGES) throw new Error(`unexpected page param: ${JSON.stringify(query)}`);
	const page = index + 1;
	const hasMore = index < TOTAL_PAGES - 1;

	return {
		page,
		limit: LIMIT,
		total: TOTAL_ITEMS,
		totalPages: TOTAL_PAGES,
		hasMore,
		...(hasMore ? { nextCursor: PAGE_CURSORS[index + 1] } : {}),
		data: Array.from({ length: index === TOTAL_PAGES - 1 ? LIMIT / 2 : LIMIT }, (_, item) => ({
			id: `title-${page}-${item}`,
			type: "movie",
			title: `Title ${page}-${item}`,
		})) as Array<SelectFields<MetadataWithRelation, F>>,
	};
}

function installClientMock() {
	return mockClientResource({
		metadata: {
			getAll: <F extends string>(query?: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting) =>
				Promise.resolve(envelopeFor(query ?? {})),
		},
		genres: {
			getAll: () => Promise.resolve({ page: 1, limit: 100, total: 0, totalPages: 0, hasMore: false, data: [] }),
		},
	});
}

await installClientMock();

const { DEFAULT_LIBRARY_FILTERS, useLibraryMetadataInfinite } = await import("@/client/hooks/use-library-metadata");

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

// Another file's module-level partial mock may have been registered while this
// file was evaluated; re-assert ours before the hook's tests run.
beforeAll(async () => {
	await installClientMock();
});

afterEach(() => {
	cleanup();
	requests.length = 0;
});

registerDomSuite();

describe("library infinite paging", () => {
	test("follows the server nextCursor instead of numbering pages past the first", async () => {
		const { result } = renderHook(() => useLibraryMetadataInfinite("library-1", "movie", { limit: LIMIT }), { wrapper });

		await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
		expect(requests).toEqual([{ cursor: undefined, page: 1 }]);
		expect(result.current.hasNextPage).toBe(true);

		for (let page = 2; page <= TOTAL_PAGES; page += 1) {
			await act(async () => {
				await result.current.fetchNextPage();
			});
			await waitFor(() => expect(result.current.data?.pages).toHaveLength(page));
		}

		expect(requests).toEqual(PAGE_CURSORS.map((cursor) => ({ cursor, page: 1 })));
		const loaded = result.current.data?.pages.flatMap((page) => page.data) ?? [];
		expect(loaded).toHaveLength(TOTAL_ITEMS);
		expect(new Set(loaded.map((row) => row.id)).size).toBe(loaded.length);
		expect(result.current.hasNextPage).toBe(false);
	});

	test("keeps numeric pages for a sort without a keyset implementation", async () => {
		const filters = { ...DEFAULT_LIBRARY_FILTERS, sortBy: "createdAt" as const };
		const { result } = renderHook(() => useLibraryMetadataInfinite("library-2", "tv_show", { limit: LIMIT, filters }), { wrapper });

		await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
		for (let page = 2; page <= TOTAL_PAGES; page += 1) {
			await act(async () => {
				await result.current.fetchNextPage();
			});
			await waitFor(() => expect(result.current.data?.pages).toHaveLength(page));
		}

		expect(requests).toEqual(Array.from({ length: TOTAL_PAGES }, (_, index) => ({ cursor: undefined, page: index + 1 })));
		expect(result.current.hasNextPage).toBe(false);
	});
});
