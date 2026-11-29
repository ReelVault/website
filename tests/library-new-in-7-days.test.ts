import { describe, expect, test } from "bun:test";
import { buildLibraryRequestParams } from "@/client/hooks/use-library-metadata";
import { addedFromLast7Days, NEW_IN_7_DAYS_MS } from "@/utils/new-in-7-days";

/** The quick filter and bell count both go through the server's addedFrom filter. */

describe("new in 7 days server query", () => {
	test("the window is seven days back from the captured instant", () => {
		const now = Date.parse("2026-11-29T12:00:00.000Z");

		expect(NEW_IN_7_DAYS_MS).toBe(7 * 24 * 60 * 60 * 1000);
		expect(addedFromLast7Days(now)).toBe("2026-11-22T12:00:00.000Z");
	});

	test("library pages send addedFrom with paging and library scope", () => {
		const addedFrom = "2026-11-22T12:00:00.000Z";
		const params = buildLibraryRequestParams("lib-1", "movie", 1, 40, { type: "movie", addedFrom });

		expect(params.addedFrom).toBe(addedFrom);
		expect(params.libraryIds).toBe("lib-1");
		expect(params.type).toBe("movie");
		expect(params.page).toBe(1);
		expect(params.limit).toBe(40);
	});

	test("bell count reads one small server page instead of scanning loaded titles", () => {
		const addedFrom = addedFromLast7Days(Date.parse("2026-11-29T12:00:00.000Z"));
		const params = buildLibraryRequestParams("lib-2", "tv_show", 1, 1, { type: "tv_show", addedFrom });

		expect(params).toMatchObject({
			addedFrom: "2026-11-22T12:00:00.000Z",
			libraryIds: "lib-2",
			page: 1,
			limit: 1,
			type: "tv_show",
		});
	});
});
