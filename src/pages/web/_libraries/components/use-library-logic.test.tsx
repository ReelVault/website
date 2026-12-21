import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { act, renderHook } from "@testing-library/react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Sorting chosen in a library becomes the profile's default for the next library. */

beforeAll(() => ensureDom());

const values = new Map<string, string>();
const storage: Storage = {
	get length() {
		return values.size;
	},
	clear: () => values.clear(),
	getItem: (key) => values.get(key) ?? null,
	key: (index) => [...values.keys()][index] ?? null,
	removeItem: (key) => {
		values.delete(key);
	},
	setItem: (key, value) => {
		values.set(key, value);
	},
};

beforeAll(() => {
	Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
});

let currentSearch: Record<string, unknown> = {};
let currentPreset: string | undefined;

interface MockLocation {
	search: Record<string, unknown>;
	state: { libraryPreset?: string };
}

await mock.module("@tanstack/react-router", () => ({
	useLocation: (options?: { select?: (location: MockLocation) => unknown }) => {
		const location: MockLocation = { search: currentSearch, state: { libraryPreset: currentPreset } };

		return options?.select ? options.select(location) : location;
	},
	useNavigate: () => () => undefined,
}));
await mock.module("@/client/hooks/use-library-metadata", () => ({ useLibraryGenres: () => ({ data: { data: [] } }) }));
await mock.module("@/client/hooks/use-metadata-facets", () => ({ useMetadataFacets: () => ({ data: undefined }) }));
await mock.module("@/client/hooks/use-current-profile", () => ({ useCurrentUser: () => ({ profile: { id: "profile-1" } }) }));

const { setLibraryViewSort, getLibraryViewPreferences, resetLibraryViewPreferences } = await import("@/utils/library-view-preferences");
const { libraryFiltersFromSearch, useLibraryLogic } = await import("@/pages/web/_libraries/components/use-library-logic");

afterEach(() => {
	values.clear();
	currentSearch = {};
	currentPreset = undefined;
});

registerDomSuite(() => {
	mock.restore();
	Reflect.deleteProperty(globalThis, "localStorage");
});

describe("last sorting per profile", () => {
	test("a sort change persists both fields without dropping other view preferences", () => {
		setLibraryViewSort("profile-1", { sortBy: "recentlyAdded" });
		setLibraryViewSort("profile-1", { sortOrder: "desc" });

		const stored = getLibraryViewPreferences("profile-1");
		expect(stored.defaultFilters.sortBy).toBe("recentlyAdded");
		expect(stored.defaultFilters.sortOrder).toBe("desc");
		expect(stored.defaultFilters.type).toBe("all");
		expect(stored.defaultFilters.genreIds).toEqual([]);
		expect(stored.view).toBe("grid");
		expect(getLibraryViewPreferences("profile-2").defaultFilters.sortBy).toBe("title");
	});

	test("the next library opens with the remembered sorting", () => {
		setLibraryViewSort("profile-1", { sortBy: "popularity", sortOrder: "desc" });

		const { result } = renderHook(() => useLibraryLogic("library-1", "movie"));

		expect(result.current.state.sortBy).toBe("popularity");
		expect(result.current.state.sortOrder).toBe("desc");
		expect(result.current.filters.sortBy).toBe("popularity");
		expect(result.current.filters.sortOrder).toBe("desc");
	});

	test("an explicit URL sort still wins over the remembered default", () => {
		setLibraryViewSort("profile-1", { sortBy: "popularity", sortOrder: "desc" });
		currentSearch = { sortBy: "title", sortOrder: "asc" };

		const { result } = renderHook(() => useLibraryLogic("library-2", "tv_show"));

		expect(result.current.state.sortBy).toBe("title");
		expect(result.current.state.sortOrder).toBe("asc");
	});

	test("the loader's filters from search equal the page's first-render filters", () => {
		currentSearch = {
			q: "anna",
			genres: "g1,g2",
			sortBy: "popularity",
			sortOrder: "desc",
			watched: "unwatched",
			yearFrom: "2001",
			ratingFrom: "6.7",
			ratingTo: "8.9",
			durationMin: "30",
			letter: "a",
			decade: "1990",
			groupBy: "genre",
			foldersFirst: "true",
		};

		const { result } = renderHook(() => useLibraryLogic("library-1", "movie"));

		// Stock profile defaults (empty storage): the loader passes the same set.
		expect(libraryFiltersFromSearch(currentSearch, "movie")).toEqual(result.current.filters);
	});

	test("a fresh preset marker reseeds the filters from the URL in place", () => {
		const { result, rerender } = renderHook(() => useLibraryLogic("library-1", "movie"));

		act(() => result.current.actions.setSearchTerm("typed"));
		expect(result.current.state.searchTerm).toBe("typed");

		// The navbar navigates with the preset's search and a fresh marker.
		currentSearch = {
			q: "preset-query",
			sortBy: "popularity",
			sortOrder: "desc",
			watched: "unwatched",
			genres: "g1",
			newIn7Days: "true",
			yearFrom: "2001",
			yearTo: "2010",
			ratingFrom: "6.7",
			ratingTo: "8.9",
			durationMin: "30",
			durationMax: "90",
		};
		currentPreset = "new-in-7-days:123";
		rerender();

		expect(result.current.state.searchTerm).toBe("preset-query");
		expect(result.current.state.sortBy).toBe("popularity");
		expect(result.current.state.sortOrder).toBe("desc");
		expect(result.current.state.watchedStatus).toBe("unwatched");
		expect(result.current.state.selectedGenresForFilter).toEqual(["g1"]);
		expect(result.current.state.newIn7Days).toBe(true);
		expect(result.current.filters.addedFrom).toBeDefined();
		// The debounced values prime on the reseed: the server filters carry
		// the preset immediately, with no debounce delay behind the toolbar.
		expect(result.current.filters.q).toBe("preset-query");
		expect(result.current.filters.yearFrom).toBe(2001);
		expect(result.current.filters.yearTo).toBe(2010);
		expect(result.current.filters.ratingFrom).toBe(6.7);
		expect(result.current.filters.ratingTo).toBe(8.9);
		expect(result.current.filters.minDurationMinutes).toBe(30);
		expect(result.current.filters.maxDurationMinutes).toBe(90);
	});

	test("ordinary typing stays debounced in the server filters", () => {
		const { result } = renderHook(() => useLibraryLogic("library-1", "movie"));

		act(() => result.current.actions.setSearchTerm("typed"));
		act(() => result.current.actions.setRange([2001, 2010]));

		expect(result.current.state.searchTerm).toBe("typed");
		expect(result.current.filters.q).toBeUndefined();
		expect(result.current.filters.yearFrom).toBeUndefined();
		expect(result.current.filters.yearTo).toBeUndefined();
	});

	test("search changes without a fresh marker do not reseed the filters", () => {
		const { result, rerender } = renderHook(() => useLibraryLogic("library-1", "movie"));

		act(() => result.current.actions.setSearchTerm("typed"));
		expect(result.current.state.searchTerm).toBe("typed");

		// Write-back (and back/forward) change the search with the marker kept:
		// the locally typed state must survive.
		currentSearch = { q: "other", sortBy: "popularity" };
		rerender();

		expect(result.current.state.searchTerm).toBe("typed");
		expect(result.current.state.sortBy).toBe("title");
		// No fresh marker, no priming: the debounced search is still the old one.
		expect(result.current.filters.q).toBeUndefined();
	});

	test("resetting view preferences restores the plain defaults", () => {
		setLibraryViewSort("profile-1", { sortBy: "updatedAt", sortOrder: "desc" });
		resetLibraryViewPreferences("profile-1");

		expect(getLibraryViewPreferences("profile-1").defaultFilters.sortBy).toBe("title");
		expect(getLibraryViewPreferences("profile-1").defaultFilters.sortOrder).toBe("asc");
	});
});
