import { describe, expect, test } from "bun:test";
import { buildLibrarySearch, type LibraryFilterState } from "@/pages/web/_libraries/components/use-library-logic";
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
