import { describe, expect, test } from "bun:test";

import { isTitleWatched, shouldHideSpoiler } from "@/utils/spoiler-free";

describe("spoiler-free rule", () => {
	test("an unwatched title hides the summary when the mode is on", () => {
		expect(shouldHideSpoiler(true, false)).toBe(true);
		expect(shouldHideSpoiler(false, false)).toBe(false);
	});

	test("server watched facts reveal the summary", () => {
		expect(isTitleWatched({ isWatched: true })).toBe(true);
		expect(isTitleWatched({ status: "watched" })).toBe(true);
		expect(isTitleWatched({ completed: true })).toBe(true);
		expect(isTitleWatched({ isWatched: false, status: "in_progress" })).toBe(false);
		expect(shouldHideSpoiler(true, isTitleWatched({ status: "watched" }))).toBe(false);
	});
});
