import { describe, expect, test } from "bun:test";

import { validateWatchlistSearch } from "@/routes/-watchlist-search";
import { parseSearchParams, stringifySearchParams } from "@/types/search-params";

/** The watchlist URL is linkable: a copied search, type, sort and page must survive a reload. */
describe("watchlist URL state", () => {
	test("round-trips search, type, sort and page through the query string", () => {
		const url = stringifySearchParams({ q: "matrix, one", type: "movie", sort: "updated", page: "3" });

		expect(url).toBe("?q=matrix%2C+one&type=movie&sort=updated&page=3");
		expect(validateWatchlistSearch(parseSearchParams(url))).toEqual({
			q: "matrix, one",
			type: "movie",
			sort: "updated",
			page: 3,
		});
	});

	test("round-trips every sort option", () => {
		for (const sort of ["added", "updated", "title", "year", "releaseDate"] as const) {
			const url = stringifySearchParams({ sort });

			expect(validateWatchlistSearch(parseSearchParams(url)).sort).toBe(sort);
		}
	});

	test("omits defaults and keeps only known filter values", () => {
		expect(validateWatchlistSearch({ q: "  ", type: "documentary", sort: "popularity", page: "1" })).toEqual({
			q: undefined,
			type: undefined,
			sort: undefined,
			page: undefined,
		});
		expect(validateWatchlistSearch({ q: "matrix", type: "tv_show", sort: "added", page: "2" })).toEqual({
			q: "matrix",
			type: "tv_show",
			sort: "added",
			page: 2,
		});
	});
});
