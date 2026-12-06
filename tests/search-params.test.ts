import { describe, expect, it } from "bun:test";
import { coerceSearchBoolean, parseSearchParams, searchPageSearchValidator, stringifySearchParams } from "@/types/search-params";
import { seededRandom } from "./helpers/property.helper";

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
