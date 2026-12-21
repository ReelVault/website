import { describe, expect, test } from "bun:test";

import type { SearchResult } from "@reelvault/sdk";

import { searchResultSubtitle } from "@/pages/web/search/components/search-result-cards.utils";

function result(fields: Pick<SearchResult, "subtitle" | "year">): SearchResult {
	return { id: "item-1", title: "Example", type: "movie", imagePath: "/v1/images/poster-1", ...fields };
}

describe("search result subtitle", () => {
	test("appends the year to a subtitle that does not contain it", () => {
		expect(searchResultSubtitle(result({ subtitle: "A subtitle", year: 2024 }))).toBe("A subtitle · 2024");
	});

	test("does not repeat a year the subtitle already is", () => {
		expect(searchResultSubtitle(result({ subtitle: "2024", year: 2024 }))).toBe("2024");
	});

	test("does not repeat a year the subtitle already contains", () => {
		expect(searchResultSubtitle(result({ subtitle: "Released 2024", year: 2024 }))).toBe("Released 2024");
	});

	test("shows the year alone when there is no subtitle", () => {
		expect(searchResultSubtitle(result({ subtitle: undefined, year: 2024 }))).toBe("2024");
	});

	test("shows the subtitle alone when there is no year", () => {
		expect(searchResultSubtitle(result({ subtitle: "Series", year: undefined }))).toBe("Series");
	});

	test("has no subtitle when there is neither a subtitle nor a year", () => {
		expect(searchResultSubtitle(result({ subtitle: undefined, year: undefined }))).toBeUndefined();
	});
});
