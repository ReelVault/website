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

const { cleanup, fireEvent, render, renderHook, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");

const FACETS = ["genre", "year", "decade", "watched", "rating", "resolution", "audioLanguage", "subtitleLanguage"] as const;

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
	decade: { "2020": { value: "2020", count: 9, exhaustive: true } },
	resolution: {
		"1080p": { value: "1080p", count: 4, exhaustive: true },
		other: { value: "other", count: 2, exhaustive: true },
	},
	audioLanguage: { en: { value: "en", label: "English", count: 5, exhaustive: true } },
	subtitleLanguage: { pl: { value: "pl", label: "Polish", count: 3, exhaustive: true } },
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
const { facetFilters } = await import("@/utils/catalog-filters");
const { FacetOptionControl, GenreFilterControl, RatingFilterControl, WatchedFilterControl } = await import(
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

	test("asks the server for resolution, audio and subtitle language counts", async () => {
		const { result } = renderHook(() => useMetadataFacets({ libraryIds: "lib-1" }, FACETS), { wrapper: Wrapper });

		await waitFor(() => expect(result.current.data).toEqual(serverFacets));

		expect(facetRequests[0]?.facets).toEqual([...FACETS]);
		expect(facetRequests[0]?.facets).toContain("resolution");
		expect(facetRequests[0]?.facets).toContain("audioLanguage");
		expect(facetRequests[0]?.facets).toContain("subtitleLanguage");
		expect(result.current.data?.resolution?.["1080p"]?.count).toBe(4);
		expect(result.current.data?.audioLanguage?.en?.label).toBe("English");
	});

	test("stream facet counts ignore their own selected filter", () => {
		const filtered = facetFilters({
			libraryIds: "lib-1",
			genreIds: "g-action",
			resolution: "1080p",
			audioLanguage: "en",
			subtitleLanguage: "pl",
		});

		expect(filtered).toEqual({ libraryIds: "lib-1", genreIds: "g-action" });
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

	test("stream facet options render server buckets and clear on a second press", () => {
		let selected = "1080p";
		const options = [
			{ value: "1080p", label: "1080P", count: 4 },
			{ value: "other", label: "Other", count: 2 },
		];
		const view = render(
			<FacetOptionControl options={options} selected={selected} onChange={(value) => (selected = value)} ariaLabel="Resolution" />,
		);

		expect(view.getByRole("button", { name: "1080P 4" }).getAttribute("aria-pressed")).toBe("true");
		expect(view.getByRole("button", { name: "Other 2" }).textContent).toContain("2");
		fireEvent.click(view.getByRole("button", { name: "1080P 4" }));
		expect(selected).toBe("");
	});
});
