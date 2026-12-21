import { afterEach, beforeAll, describe, expect, test } from "bun:test";

import type {
	CursorPaginationQuery,
	FieldsQuery,
	MetadataFilters,
	MetadataGroupBy,
	MetadataSorting,
	MetadataWithRelation,
	Page,
	SelectFields,
} from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { metadataKeys } from "@/client/utils/query-keys";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";
import { addedFromLast7Days } from "@/utils/new-in-7-days";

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
overwriteGetLocale(() => "en");

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");

const LIMIT = 40;
const TOTAL_PAGES = 7; // 260 titles — the old client cap stopped at page 5 (200).
const TOTAL_ITEMS = LIMIT * (TOTAL_PAGES - 1) + LIMIT / 2;
const PAGE_CURSORS: Array<string | undefined> = [undefined, "cursor-2", "cursor-3", "cursor-4", "cursor-5", "cursor-6", "cursor-7"];
const requests: Array<{ cursor: string | undefined; page: number }> = [];
const rawRequests: Array<CursorPaginationQuery & MetadataFilters & MetadataSorting & { fields?: string; include?: unknown }> = [];
const genreRequests: number[] = [];
const GENRE_TOTAL = 130;

function envelopeFor<F extends string>(
	query: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting,
): Page<SelectFields<MetadataWithRelation, F>> {
	requests.push({ cursor: query.cursor, page: query.page ?? 1 });
	rawRequests.push(query);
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
			list: <F extends string>(query?: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting) =>
				Promise.resolve(envelopeFor(query ?? {})),
		},
		genres: {
			list: (query?: { page?: number }) => {
				const page = query?.page ?? 1;
				genreRequests.push(page);
				const limit = 100;
				const start = (page - 1) * limit;
				const count = Math.max(0, Math.min(limit, GENRE_TOTAL - start));

				return Promise.resolve({
					page,
					limit,
					total: GENRE_TOTAL,
					totalPages: Math.ceil(GENRE_TOTAL / limit),
					hasMore: start + count < GENRE_TOTAL,
					data: Array.from({ length: count }, (_, index) => ({
						id: `genre-${start + index + 1}`,
						name: `Genre ${start + index + 1}`,
					})),
				});
			},
		},
	});
}

await installClientMock();

const { DEFAULT_LIBRARY_FILTERS, buildLibraryRequestParams, useLibraryGenres, useLibraryMetadataInfinite, useNewIn7DaysCount } =
	await import("@/client/hooks/use-library-metadata");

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
	rawRequests.length = 0;
	genreRequests.length = 0;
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

describe("library genres catalog", () => {
	test("reads past the first 100 genres to the end of the catalog", async () => {
		const { result } = renderHook(() => useLibraryGenres(), { wrapper });

		await waitFor(() => expect(result.current.data?.data).toHaveLength(GENRE_TOTAL));
		expect(result.current.data?.total).toBe(GENRE_TOTAL);
		expect(result.current.data?.data.at(-1)?.id).toBe(`genre-${GENRE_TOTAL}`);
		expect(genreRequests).toEqual([1, 2]);
	});
});

describe("library-new-in-7-days", () => {
	describe("new in 7 days server query", () => {
		test("library pages send addedFrom with paging and library scope", () => {
			const addedFrom = "2026-11-22T12:00:00.000Z";
			const params = buildLibraryRequestParams("lib-1", "movie", 1, 40, { type: "movie", addedFrom });

			expect(params.addedFrom).toBe(addedFrom);
			expect(params.libraryIds).toBe("lib-1");
			expect(params.type).toBe("movie");
			expect(params.page).toBe(1);
			expect(params.limit).toBe(40);
		});

		test("bell count reads one small server page instead of scanning loaded titles", () => {
			const addedFrom = addedFromLast7Days(Date.parse("2026-11-29T12:00:00.000Z"));
			const params = buildLibraryRequestParams("lib-2", "tv_show", 1, 1, { type: "tv_show", addedFrom });

			expect(params).toMatchObject({
				addedFrom: "2026-11-22T12:00:00.000Z",
				libraryIds: "lib-2",
				page: 1,
				limit: 1,
				type: "tv_show",
			});
		});

		test("the bell count requests only the id field with no includes or card projection", async () => {
			const addedFrom = addedFromLast7Days(Date.parse("2026-11-29T12:00:00.000Z"));
			const { result } = renderHook(() => useNewIn7DaysCount({ libraryId: "lib-2", type: "tv_show", addedFrom }), { wrapper });

			await waitFor(() => expect(result.current.data).toBe(TOTAL_ITEMS));
			expect(rawRequests).toHaveLength(1);
			expect(rawRequests[0]).toMatchObject({
				addedFrom: "2026-11-22T12:00:00.000Z",
				libraryIds: "lib-2",
				page: 1,
				limit: 1,
				type: "tv_show",
				fields: "id",
			});
			expect(rawRequests[0]).not.toHaveProperty("include");
			expect(rawRequests[0]).not.toHaveProperty("imageTypes");
		});
	});
});

describe("library-rating-range", () => {
	describe("rating range server request", () => {
		test("the exact decimals reach the metadata request and its query key", () => {
			const filters = { ratingFrom: 6.7, ratingTo: 8.9, sortBy: "title" as const, sortOrder: "asc" as const };
			const params = buildLibraryRequestParams("library-1", "movie", 1, 40, filters);

			expect(params.ratingFrom).toBe(6.7);
			expect(params.ratingTo).toBe(8.9);
			expect(metadataKeys.library("library-1", "movie", 40, filters)).not.toEqual(
				metadataKeys.library("library-1", "movie", 40, { ...filters, ratingFrom: 6.8 }),
			);
			expect(metadataKeys.facets({ ...filters, libraryIds: "library-1" }, ["genre"])).not.toEqual(
				metadataKeys.facets({ ...filters, ratingTo: 9 }, ["genre"]),
			);
		});

		test("the removable chip uses the same range label as the control", () => {
			expect(String(m.web_filter_rating_range({ min: 6.7, max: 8.9 }))).toBe("Rating: 6.7–8.9");
			expect(String(m.web_filter_rating_any())).toBe("Any rating");
		});
	});
});

describe("library-grouping", () => {
	describe("library grouping request", () => {
		test("sends quick search and every ordering modifier to the server", () => {
			const filters = {
				q: "matrix",
				groupBy: "decade" as MetadataGroupBy,
				foldersFirst: true,
				unwatchedFirst: true,
			};
			const query = buildLibraryRequestParams("lib-1", "movie", 2, 40, filters);

			expect(query.q).toBe("matrix");
			expect(query.groupBy).toBe("decade");
			expect(query.foldersFirst).toBe(true);
			expect(query.unwatchedFirst).toBe(true);
			expect(query.page).toBe(2);
			expect(query.libraryIds).toBe("lib-1");
		});

		test("omits disabled modifiers", () => {
			const query = buildLibraryRequestParams("lib-1", "tv_show", 1, 40, { groupBy: "none", foldersFirst: false });

			expect(query.groupBy).toBe("none");
			expect(query.foldersFirst).toBe(false);
			expect(query.q).toBeUndefined();
		});

		test("asks for the posters only, since a library card draws nothing else", () => {
			expect(buildLibraryRequestParams("lib-1", "movie", 1, 40, {}).imageTypes).toBe("poster");
		});
	});
});

describe("library filter combination pruning", () => {
	test("keeps the current and previous combinations, drops older ones as they fall out", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

		function pruneWrapper({ children }: { children: ReactNode }) {
			return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		}

		const filtersA = { ...DEFAULT_LIBRARY_FILTERS };
		const filtersB = { ...DEFAULT_LIBRARY_FILTERS, sortBy: "createdAt" as const };
		const filtersC = { ...DEFAULT_LIBRARY_FILTERS, sortOrder: "desc" as const };
		const keyA = metadataKeys.library("library-prune", "movie", LIMIT, filtersA);
		const keyB = metadataKeys.library("library-prune", "movie", LIMIT, filtersB);
		const keyC = metadataKeys.library("library-prune", "movie", LIMIT, filtersC);

		const { result, rerender } = renderHook(
			(filters: typeof filtersA | typeof filtersB | typeof filtersC) =>
				useLibraryMetadataInfinite("library-prune", "movie", { limit: LIMIT, filters }),
			{ wrapper: pruneWrapper, initialProps: filtersA },
		);

		await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
		expect(client.getQueryCache().find({ queryKey: keyA, exact: true })).toBeDefined();

		rerender(filtersB);

		await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
		// One step back is still resident.
		expect(client.getQueryCache().find({ queryKey: keyA, exact: true })).toBeDefined();
		expect(client.getQueryCache().find({ queryKey: keyB, exact: true })).toBeDefined();

		rerender(filtersC);

		await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
		await waitFor(() => expect(client.getQueryCache().find({ queryKey: keyA, exact: true })).toBeUndefined());
		expect(client.getQueryCache().find({ queryKey: keyB, exact: true })).toBeDefined();
		expect(client.getQueryCache().find({ queryKey: keyC, exact: true })).toBeDefined();
	});
});
