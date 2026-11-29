import { describe, expect, test } from "bun:test";
import { buildLibraryRequestParams } from "@/client/hooks/use-library-metadata";
import { metadataKeys } from "@/client/utils/query-keys";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { validateLibrarySearch } from "@/routes/-library-search";
import {
	buildLibrarySearch,
	type LibraryFilterState,
} from "@/pages/web/_libraries/components/use-library-logic";
import {
	isDefaultRatingRange,
	normalizeRatingRange,
	parseRatingBound,
	ratingRangeFromParams,
} from "@/pages/web/_libraries/components/library-rating";

overwriteGetLocale(() => "en");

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

describe("rating range parsing", () => {
	test("decimals are kept, bounds are clamped and reversed URL bounds are ordered", () => {
		expect(parseRatingBound("6.7", 0)).toBe(6.7);
		expect(parseRatingBound("nope", 3)).toBe(3);
		expect(parseRatingBound("42", 0)).toBe(10);
		expect(parseRatingBound("-2", 10)).toBe(0);
		expect(ratingRangeFromParams("8.9", "6.7")).toEqual([6.7, 8.9]);
		expect(ratingRangeFromParams(undefined, "7.25")).toEqual([0, 7.3]);
		expect(normalizeRatingRange([9.99, 2.01])).toEqual([2, 10]);
		expect(isDefaultRatingRange([0, 10])).toBe(true);
		expect(isDefaultRatingRange([0, 8.9])).toBe(false);
	});
});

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
