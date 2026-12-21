import { describe, expect, test } from "bun:test";

import { addedFromLast7Days, NEW_IN_7_DAYS_MS } from "@/utils/new-in-7-days";

/** The quick filter and bell count both go through the server's addedFrom filter. */

describe("new in 7 days server query", () => {
	test("the window is seven days back from the captured instant", () => {
		const now = Date.parse("2026-11-29T12:00:00.000Z");

		expect(NEW_IN_7_DAYS_MS).toBe(7 * 24 * 60 * 60 * 1000);
		expect(addedFromLast7Days(now)).toBe("2026-11-22T12:00:00.000Z");
	});
});
