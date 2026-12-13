import { describe, expect, test } from "bun:test";
import { buildLibrarySearch, type LibraryFilterState, libraryFiltersFromSearch } from "@/pages/web/_libraries/components/use-library-logic";
import { validateLibrarySearch } from "@/routes/-library-search";

const BASE_FILTERS: LibraryFilterState = {
	debouncedSearch: "",
	sortBy: "title",
	sortOrder: "asc",
	debouncedRange: [1900, new Date().getFullYear()],
	debouncedRatingRange: [0, 10],
	selectedGenresForFilter: [],
	debouncedDurationRange: [0, 240],
	watchedStatus: "all",
	userRating: "all",
	letter: "",
	decade: "",
	resolution: "",
	audioLanguage: "",
	subtitleLanguage: "",
	groupBy: "none",
	foldersFirst: false,
	unwatchedFirst: false,
	newIn7Days: false,
};

describe("rating range URL state", () => {
	test("a chosen range round-trips through search params and reloads", () => {
		const search = buildLibrarySearch({ view: "grid" }, { ...BASE_FILTERS, debouncedRatingRange: [6.7, 8.9] });

		expect(search.ratingFrom).toBe("6.7");
		expect(search.ratingTo).toBe("8.9");
		expect(search.view).toBe("grid");
		expect(validateLibrarySearch(search).ratingFrom).toBe("6.7");
		expect(validateLibrarySearch(search).ratingTo).toBe("8.9");
	});

	test("the Any state drops both params instead of writing 0–10", () => {
		const search = buildLibrarySearch({}, BASE_FILTERS);

		expect(search.ratingFrom).toBeUndefined();
		expect(search.ratingTo).toBeUndefined();
	});
});

describe("library loader filters from search", () => {
	test("a filtered deep link maps to the page's server filters, not the defaults", () => {
		const filters = libraryFiltersFromSearch(
			validateLibrarySearch({
				q: "anna",
				genres: "g1,g2",
				sortBy: "popularity",
				sortOrder: "desc",
				watched: "watched",
				yearFrom: "2001",
				ratingFrom: "6.7",
				ratingTo: "8.9",
				durationMin: "30",
				letter: "a",
				decade: "1990",
			}),
			"movie",
		);

		expect(filters).toMatchObject({
			q: "anna",
			genreIds: "g1,g2",
			sortBy: "popularity",
			sortOrder: "desc",
			watchedStatus: "watched",
			yearFrom: 2001,
			ratingFrom: 6.7,
			ratingTo: 8.9,
			minDurationMinutes: 30,
			startsWith: "A",
			decade: 1990,
		});
	});

	test("an empty search is the stock default view", () => {
		const filters = libraryFiltersFromSearch({}, "tv_show");

		expect(filters).toMatchObject({ sortBy: "title", sortOrder: "asc", groupBy: "none", foldersFirst: false, unwatchedFirst: false });
		expect(filters.q).toBeUndefined();
		expect(filters.genreIds).toBeUndefined();
		expect(filters.type).toBeUndefined();
		expect(filters.addedFrom).toBeUndefined();
	});
});
