import { describe, expect, test } from "bun:test";

import {
	isDefaultRatingRange,
	normalizeRatingRange,
	parseRatingBound,
	ratingRangeFromParams,
} from "@/pages/web/_libraries/components/library-rating";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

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
