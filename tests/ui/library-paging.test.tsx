import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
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
import { withOverrides } from "./client-mock";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * A library larger than five pages must keep loading from the server envelope's
 * `totalPages`. The mock deliberately omits `hasMore` (pre-migration servers still
 * do), so continuation has to be derived from `page < totalPages`.
 *
 * Other test files mock `@/client/client` with partial objects, so this file owns
 * a complete fake of the resources the hook reads before importing the hook.
 */
ensureDom();

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");

const LIMIT = 40;
const TOTAL_PAGES = 7; // 280 titles — the old client cap stopped at page 5 (200).
const requestedPages: number[] = [];

/** Pre-migration server shape: `hasMore` is absent, so paging must use `totalPages`. */
type LegacyPage<T> = Omit<CursorPaginatedResponse<T>, "hasMore">;

function envelopeFor<F extends string>(
	query: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting,
): LegacyPage<SelectFields<MetadataWithRelation, F>> {
	const page = query.page ?? 1;
	requestedPages.push(page);

	return {
		page,
		limit: LIMIT,
		total: LIMIT * TOTAL_PAGES,
		totalPages: TOTAL_PAGES,
		data: Array.from({ length: LIMIT }, (_, index) => ({
			id: `title-${page}-${index}`,
			type: "movie",
			title: `Title ${page}-${index}`,
		})) as Array<SelectFields<MetadataWithRelation, F>>,
	};
}

const realClient = await import("@/client/client");

function installClientMock() {
	return mock.module("@/client/client", () => ({
		...realClient,
		reelvault: withOverrides(realClient.reelvault, {
			metadata: withOverrides(realClient.reelvault.metadata, {
				getAll: <F extends string>(query?: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting) =>
					Promise.resolve(envelopeFor(query ?? {}) as CursorPaginatedResponse<SelectFields<MetadataWithRelation, F>>),
			}),
			genres: withOverrides(realClient.reelvault.genres, {
				getAll: () => Promise.resolve({ page: 1, limit: 100, total: 0, totalPages: 0, hasMore: false, data: [] }),
			}),
		}),
	}));
}

await installClientMock();

const { useLibraryMetadataInfinite } = await import("@/client/hooks/use-library-metadata");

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
	requestedPages.length = 0;
});

afterAll(async () => {
	// Let React's scheduler finish queued work before the browser-like globals go away.
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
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
