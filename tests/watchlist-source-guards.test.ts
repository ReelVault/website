import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

/** Filtering and sorting belong to the watchlist SQL query, not to a downloaded list. */
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const hook = read("../src/client/hooks/use-watchlist.ts");
const grid = read("../src/pages/web/watchlist/sections/watchlist-grid.tsx");

describe("watchlist query ownership", () => {
	test("the grid renders server results without sorting or filtering them locally", () => {
		expect(grid).not.toContain("toSorted");
		expect(grid).not.toContain(".filter(");
		expect(grid).not.toContain("useState");
	});

	test("the hook no longer downloads the whole watchlist", () => {
		expect(hook).not.toContain("fetchFullWatchlist");
		expect(hook).not.toContain("MAX_WATCHLIST_PAGES");
		expect(hook).toContain("page: search.page ?? 1");
		expect(hook).toContain("limit: WATCHLIST_PAGE_LIMIT");
	});
});
