import { describe, expect, it } from "bun:test";

import { searchKeys } from "@/client/utils/query-keys";
import { buildSearchRequest, SEARCH_FIELDS, SEARCH_PAGE_LIMIT } from "@/client/utils/search-request";
import { parseSearchTypes } from "@/types/search-params";

describe("universal search request", () => {
	it("projects exactly the fields the result cards render", () => {
		expect(SEARCH_FIELDS).toBe("type,id,title,subtitle,imagePath,year");
	});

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
