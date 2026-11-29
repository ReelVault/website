import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { FacetQuery, FacetResults, MetadataFilters } from "@reelvault/sdk";
import type { QueryClient as QueryClientInstance } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { withOverrides } from "./client-mock";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * Filter options must be counted by the server's facet endpoint, not by downloading
 * a full catalog and grouping it in the browser.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render, renderHook, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");

const FACETS = ["genre", "year", "watched", "rating"] as const;

const serverFacets: FacetResults = {
	genre: { "g-action": { value: "g-action", label: "Action", count: 7, exhaustive: true } },
	year: {
		"1999": { value: "1999", count: 2, exhaustive: true },
		"2018": { value: "2018", count: 5, exhaustive: true },
	},
	watched: {
		watched: { value: "watched", count: 3, exhaustive: true },
		unwatched: { value: "unwatched", count: 4, exhaustive: true },
	},
	rating: { liked: { value: "liked", count: 6, exhaustive: true } },
};

const facetRequests: Array<MetadataFilters & FacetQuery> = [];
const listRequests: unknown[] = [];

const realClient = await import("@/client/client");

function installClientMock() {
	return mock.module("@/client/client", () => ({
		...realClient,
		reelvault: withOverrides(realClient.reelvault, {
			metadata: withOverrides(realClient.reelvault.metadata, {
				getFacets: (query: MetadataFilters & FacetQuery) => {
					facetRequests.push(query);

					return Promise.resolve(serverFacets);
				},
				getAll: (query: unknown) => {
					listRequests.push(query);

					return Promise.resolve({ data: [], page: 1, limit: 40, total: 0, totalPages: 0, hasMore: false });
				},
			}),
			genres: withOverrides(realClient.reelvault.genres, {
				getAll: (query: unknown) => {
					listRequests.push(query);

					return Promise.resolve({ data: [], page: 1, limit: 100, total: 0, totalPages: 0, hasMore: false });
				},
			}),
		}),
	}));
}

await installClientMock();

const { useMetadataFacets } = await import("@/client/hooks/use-metadata-facets");
const { GenreFilterControl, RatingFilterControl, WatchedFilterControl } = await import(
	"@/pages/web/_libraries/components/library-filter-controls"
);

let queryClient: QueryClientInstance;

function Wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

const noChange = () => undefined;

beforeAll(async () => {
	await installClientMock();
});

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
	cleanup();
	facetRequests.length = 0;
	listRequests.length = 0;
});

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("metadata facets", () => {
	test("sends the active filters and the requested facet list without paging or sorting", async () => {
		const filters: MetadataFilters = {
			title: "matrix",
			genreIds: "g-action",
			yearFrom: 2000,
			watchedStatus: "watched",
			userRating: "liked",
			libraryIds: "lib-1",
		};
		const { result } = renderHook(() => useMetadataFacets(filters, FACETS), { wrapper: Wrapper });

		await waitFor(() => expect(result.current.data).toEqual(serverFacets));

		expect(facetRequests).toEqual([{ ...filters, facets: [...FACETS] }]);
		expect(facetRequests[0]).not.toHaveProperty("page");
		expect(facetRequests[0]).not.toHaveProperty("limit");
		expect(facetRequests[0]).not.toHaveProperty("sortBy");
		expect(result.current.data?.genre?.["g-action"]?.count).toBe(7);
	});

	test("uses one cached entry per filter set and refetches when a filter changes", async () => {
		const base: MetadataFilters = { libraryIds: "lib-1", watchedStatus: "watched" };
		const view = renderHook(({ filters }) => useMetadataFacets(filters, FACETS), {
			initialProps: { filters: base },
			wrapper: Wrapper,
		});

		await waitFor(() => expect(view.result.current.data).toEqual(serverFacets));
		expect(facetRequests).toHaveLength(1);

		view.rerender({ filters: { ...base, genreIds: "g-drama" } });
		await waitFor(() => expect(facetRequests).toHaveLength(2));
		expect(facetRequests[1]?.genreIds).toBe("g-drama");

		view.rerender({ filters: base });
		await waitFor(() => expect(view.result.current.data?.genre?.["g-action"]?.count).toBe(7));
		expect(facetRequests).toHaveLength(2);
	});

	test("does not download a title list to compute counts", async () => {
		const { result } = renderHook(() => useMetadataFacets({ libraryIds: "lib-1" }, FACETS), { wrapper: Wrapper });

		await waitFor(() => expect(result.current.data).toEqual(serverFacets));

		expect(facetRequests).toHaveLength(1);
		expect(listRequests).toEqual([]);
	});
});

describe("filter option counts", () => {
	test("renders a server count next to each option and none for missing buckets", () => {
		const view = render(
			<>
				<GenreFilterControl genres={[{ id: "g-action", name: "Action" }]} selected={[]} onChange={noChange} counts={{ "g-action": 7 }} />
				<WatchedFilterControl value="all" onChange={noChange} counts={{ watched: 3 }} />
				<RatingFilterControl value="all" onChange={noChange} counts={{ liked: 6 }} />
			</>,
		);

		expect(view.getByRole("button", { name: "Action 7" }).textContent).toContain("7");
		expect(view.getByRole("button", { name: "Watched 3" }).textContent).toContain("3");
		expect(view.getByRole("button", { name: "Liked 6" }).textContent).toContain("6");
		expect(view.getByRole("button", { name: "Unwatched" }).textContent).toBe("Unwatched");
	});
});
