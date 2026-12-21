import { describe, expect, it, test } from "bun:test";

import { seededRandom } from "@/test-utils/property.helper";
import {
	coerceSearchBoolean,
	curationSearchValidator,
	downloadsListParamsFromSearch,
	downloadsPageSearchValidator,
	downloadsSearchFromListParams,
	MEDIA_FILES_PAGE_SIZE,
	mediaFilesPageSearchValidator,
	parsePageParam,
	parseSearchParams,
	redirectSearchValidator,
	searchPageSearchValidator,
	stringifySearchParams,
} from "@/types/search-params";

describe("curation list query", () => {
	test("the route keeps only known filters and whole page numbers", () => {
		expect(
			curationSearchValidator({
				q: "Show",
				libraryId: "lib-1",
				status: "ignored",
				source: "decode",
				reason: "probe_failed",
				blocked: "false",
				page: "2",
			}),
		).toEqual({ q: "Show", libraryId: "lib-1", status: "ignored", source: "decode", reason: "probe_failed", blocked: false, page: 2 });
		expect(curationSearchValidator({ q: "", status: "unknown", source: "watcher", reason: 7, blocked: "maybe", page: "0" })).toEqual({});
	});
});

describe("search-params", () => {
	describe("search param serialization", () => {
		it("keeps plain string values unquoted", () => {
			expect(stringifySearchParams({ yearFrom: "1901", genreMode: "true", q: "matrix" })).toBe("?yearFrom=1901&genreMode=true&q=matrix");
		});

		it("round-trips plain values as strings", () => {
			const parsed = parseSearchParams("?yearFrom=1901&genreMode=true&page=2");
			expect(parsed).toEqual({ yearFrom: "1901", genreMode: "true", page: "2" });
		});

		it("reads back the previous JSON-quoted form", () => {
			const parsed = parseSearchParams("?yearFrom=%221901%22&genreMode=%22true%22");
			expect(parsed).toEqual({ yearFrom: "1901", genreMode: "true" });
		});

		it("skips empty values and appends arrays as repeated params", () => {
			expect(stringifySearchParams({ q: "", tags: ["a", "b"] })).toBe("?tags=a&tags=b");
			expect(parseSearchParams("?tags=a&tags=b")).toEqual({ tags: ["a", "b"] });
		});

		it("coerces boolean spellings without treating other strings as booleans", () => {
			expect(coerceSearchBoolean("true")).toBe(true);
			expect(coerceSearchBoolean("false")).toBe(false);
			expect(coerceSearchBoolean("0")).toBe(false);
			expect(coerceSearchBoolean("")).toBe(false);
			expect(coerceSearchBoolean(undefined)).toBeUndefined();
			expect(coerceSearchBoolean(true)).toBe(true);
		});

		it("keeps only a non-empty string q for the search page", () => {
			expect(searchPageSearchValidator({ q: "matrix" })).toEqual({ q: "matrix" });
			expect(searchPageSearchValidator({ q: "  " })).toEqual({});
			expect(searchPageSearchValidator({ q: "" })).toEqual({});
			expect(searchPageSearchValidator({ q: 5 })).toEqual({});
			expect(searchPageSearchValidator({ q: ["matrix"] })).toEqual({});
		});

		it("keeps the media files episode scope, query and page inside the server offset ceiling", () => {
			expect(mediaFilesPageSearchValidator({ episode: "ep-1", label: "1. Pilot", q: "needle", page: 2 })).toEqual({
				episode: "ep-1",
				label: "1. Pilot",
				q: "needle",
				page: 2,
			});
			expect(mediaFilesPageSearchValidator({ episode: "", label: "  ", q: "  ", page: 1 })).toEqual({});
			expect(mediaFilesPageSearchValidator({ episode: 7, label: false, q: ["x"], page: MEDIA_FILES_PAGE_SIZE + 2 })).toEqual({});
			expect(mediaFilesPageSearchValidator({ page: Math.floor(10_000 / MEDIA_FILES_PAGE_SIZE) + 1 })).toEqual({
				page: Math.floor(10_000 / MEDIA_FILES_PAGE_SIZE) + 1,
			});
		});
	});

	it("round-trips every string and repeated value the router can serialize", () => {
		const random = seededRandom(0x5ea4c4);
		const characters = [
			"a",
			"b",
			" ",
			'"',
			"'",
			"{",
			"}",
			"[",
			"]",
			":",
			",",
			"&",
			"=",
			"%",
			"+",
			"\\",
			"é",
			"😀",
			"0",
			"1",
			"-",
			"_",
			".",
			"~",
			"?",
			"/",
			"#",
			";",
		];
		const text = () =>
			Array.from({ length: 1 + Math.floor(random() * 8) }, () => characters[Math.floor(random() * characters.length)]).join("");

		for (let run = 0; run < 300; run++) {
			const input: Record<string, unknown> = {};
			for (let field = 0; field < 1 + Math.floor(random() * 3); field++) {
				const key = `k${Math.floor(random() * 4)}`;
				input[key] = random() < 0.3 ? Array.from({ length: 2 + Math.floor(random() * 3) }, text) : text();
			}

			expect(parseSearchParams(stringifySearchParams(input))).toEqual(input);
		}
	});
});

describe("query-keys", () => {
	describe("redirectSearchValidator", () => {
		it("passes through an optional redirect string", () => {
			expect(redirectSearchValidator({ redirect: "/admin" })).toEqual({ redirect: "/admin" });
			expect(redirectSearchValidator({})).toEqual({});
		});

		it("drops non-string redirect instead of throwing (zod kept out of the eager route graph)", () => {
			expect(redirectSearchValidator({ redirect: 42 })).toEqual({});
		});

		it("keeps only root-relative internal paths (no open redirect after sign-in)", () => {
			expect(redirectSearchValidator({ redirect: "https://evil.example/phish" })).toEqual({});
			expect(redirectSearchValidator({ redirect: "//evil.example" })).toEqual({});
			expect(redirectSearchValidator({ redirect: "/\\evil.example" })).toEqual({});
			expect(redirectSearchValidator({ redirect: ["javascript", "alert(1)"].join(":") })).toEqual({});
			expect(redirectSearchValidator({ redirect: "/dash board" })).toEqual({});
			expect(redirectSearchValidator({ redirect: "/player/abc?collection=true" })).toEqual({ redirect: "/player/abc?collection=true" });
		});
	});
});

describe("universal-search", () => {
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
			expect(searchPageSearchValidator({ q: "matrix", types: ["movie", "tv_show"], page: "418" })).toEqual({
				q: "matrix",
				types: "movie,tv_show",
			});
		});

		it("keeps the last page whose offset fits the server ceiling at the search page size (24)", () => {
			// 417*24 = 10,008 rows read before it — the last page starting at offset 9,984.
			expect(searchPageSearchValidator({ q: "matrix", page: "202" })).toEqual({ q: "matrix", page: 202 });
			expect(searchPageSearchValidator({ q: "matrix", page: "417" })).toEqual({ q: "matrix", page: 417 });
			expect(searchPageSearchValidator({ q: "matrix", page: "418" })).toEqual({ q: "matrix" });
		});

		it("caps the curation page at the ceiling for its 50-row page size", () => {
			expect(curationSearchValidator({ page: "201" })).toEqual({ page: 201 });
			expect(curationSearchValidator({ page: "202" })).toEqual({});
		});

		it("caps the page at the server offset ceiling for the caller's page size", () => {
			expect(parsePageParam("501", { pageSize: 20 })).toBe(501);
			expect(parsePageParam("502", { pageSize: 20 })).toBeUndefined();
			expect(parsePageParam("999999", { pageSize: 48 })).toBeUndefined();
			expect(parsePageParam("1", { pageSize: 20 })).toBeUndefined();
			expect(parsePageParam("2.5", { pageSize: 20 })).toBeUndefined();
			expect(parsePageParam("", { pageSize: 20 })).toBeUndefined();
		});
	});
});

describe("downloads manager URL state", () => {
	test("round-trips search, filters, sort and page through the query string", () => {
		const url = stringifySearchParams({
			q: "pilot, one",
			status: "failed",
			type: "series",
			sortBy: "title",
			sortOrder: "asc",
			page: "3",
		});

		expect(url).toBe("?q=pilot%2C+one&status=failed&type=series&sortBy=title&sortOrder=asc&page=3");
		expect(downloadsPageSearchValidator(parseSearchParams(url))).toEqual({
			q: "pilot, one",
			status: "failed",
			type: "series",
			sortBy: "title",
			sortOrder: "asc",
			page: 3,
		});
	});

	test("drops unknown values and the default page instead of sending them", () => {
		expect(
			downloadsPageSearchValidator({
				q: "  ",
				status: "all",
				type: "documentary",
				sortBy: "popularity",
				sortOrder: "sideways",
				page: "1",
			}),
		).toEqual({});
		expect(downloadsPageSearchValidator({ status: "completed", type: "movie", sortBy: "size", sortOrder: "desc", page: "2" })).toEqual({
			status: "completed",
			type: "movie",
			sortBy: "size",
			sortOrder: "desc",
			page: 2,
		});
	});

	test("caps the page at the server offset ceiling for the 25-row page size", () => {
		expect(downloadsPageSearchValidator({ page: "401" })).toEqual({ page: 401 });
		expect(downloadsPageSearchValidator({ page: "402" })).toEqual({});
	});

	test("maps the URL to the list request and back to its canonical form", () => {
		expect(downloadsListParamsFromSearch(downloadsPageSearchValidator({}))).toEqual({
			page: 1,
			limit: 25,
			sortBy: "createdAt",
			sortOrder: "desc",
		});

		const params = downloadsListParamsFromSearch({
			q: "pilot",
			status: "failed",
			type: "series",
			sortBy: "title",
			sortOrder: "asc",
			page: 3,
		});
		expect(params).toEqual({
			q: "pilot",
			status: "failed",
			type: "series",
			sortBy: "title",
			sortOrder: "asc",
			page: 3,
			limit: 25,
		});
		expect(downloadsSearchFromListParams(params)).toEqual({
			q: "pilot",
			status: "failed",
			type: "series",
			sortBy: "title",
			sortOrder: "asc",
			page: 3,
		});

		// The `all` sentinels, the default sort and the first page stay out of the address.
		expect(
			downloadsSearchFromListParams({ page: 1, limit: 25, status: "all", type: "all", sortBy: "createdAt", sortOrder: "desc" }),
		).toEqual({});
	});
});
