import { describe, expect, it } from "bun:test";
import { searchKeys } from "@/client/utils/query-keys";
import { buildSearchRequest, SEARCH_FIELDS, SEARCH_PAGE_LIMIT } from "@/client/utils/search-request";
import { parseSearchParams, parseSearchTypes, searchPageSearchValidator, stringifySearchParams } from "@/types/search-params";

describe("universal search request", () => {
	it("sends q, types, page, limit and the projected fields to one server query", () => {
		expect(buildSearchRequest(" matrix ", "movie,tv_show", 3)).toEqual({
			q: "matrix",
			types: "movie,tv_show",
			page: 3,
			limit: SEARCH_PAGE_LIMIT,
			fields: SEARCH_FIELDS,
		});
		expect(buildSearchRequest("matrix", undefined, 1)).toEqual({
			q: "matrix",
			types: "movie,tv_show,person,collection,genre,company,episode",
			page: 1,
			limit: SEARCH_PAGE_LIMIT,
			fields: SEARCH_FIELDS,
		});
	});

	it("accepts a single type, comma-separated types and repeated keys, and drops unknown kinds", () => {
		expect(parseSearchTypes("movie")).toBe("movie");
		expect(parseSearchTypes("movie,tv_show")).toBe("movie,tv_show");
		expect(parseSearchTypes(["movie", "person,company"])).toBe("movie,person,company");
		expect(parseSearchTypes("movie, movie,documentary")).toBe("movie");
		expect(parseSearchTypes(["episode", 42])).toBeUndefined();
		expect(parseSearchTypes("keyword")).toBeUndefined();
		expect(parseSearchTypes("keyword,movie")).toBe("movie");
	});

	it("keeps distinct cache keys for query, type and page changes", () => {
		const base = buildSearchRequest("matrix", "movie", 1);
		expect(searchKeys.universal(base)).toEqual(["search", "universal", base]);
		expect(searchKeys.universal(base)).not.toEqual(searchKeys.universal(buildSearchRequest("matrix2", "movie", 1)));
		expect(searchKeys.universal(base)).not.toEqual(searchKeys.universal(buildSearchRequest("matrix", "person", 1)));
		expect(searchKeys.universal(base)).not.toEqual(searchKeys.universal(buildSearchRequest("matrix", "movie", 2)));
	});
});

describe("search page URL state", () => {
	it("round-trips q, types and page through the query string", () => {
		const url = stringifySearchParams({ q: "matrix, one", types: "movie,tv_show", page: "3" });

		expect(url).toBe("?q=matrix%2C+one&types=movie%2Ctv_show&page=3");
		expect(searchPageSearchValidator(parseSearchParams(url))).toEqual({ q: "matrix, one", types: "movie,tv_show", page: 3 });
		expect(searchPageSearchValidator(parseSearchParams("?q=matrix&types=person"))).toEqual({ q: "matrix", types: "person" });
	});

	it("omits the default page and drops invalid values instead of sending them", () => {
		expect(searchPageSearchValidator({ q: "  ", types: "documentary", page: "0" })).toEqual({});
		expect(searchPageSearchValidator({ q: "matrix", types: "movie", page: 1 })).toEqual({ q: "matrix", types: "movie" });
		expect(searchPageSearchValidator({ q: "matrix", types: ["movie", "tv_show"], page: "202" })).toEqual({
			q: "matrix",
			types: "movie,tv_show",
		});
	});

	it("keeps the last page whose offset fits the server ceiling", () => {
		expect(searchPageSearchValidator({ q: "matrix", page: "201" })).toEqual({ q: "matrix", page: 201 });
		expect(searchPageSearchValidator({ q: "matrix", page: "202" })).toEqual({ q: "matrix" });
	});
});
