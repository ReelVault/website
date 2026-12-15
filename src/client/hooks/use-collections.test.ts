import { describe, expect, test } from "bun:test";
import { COLLECTION_ITEMS_SORT } from "@reelvault/sdk/common";

/**
 * `COLLECTION_ITEMS_SORT` (from `@reelvault/sdk/common`) is the single source
 * mapping a collection's stored sort mode to the server sort every consumer
 * (web page, route loader, admin editor, player drawer/controller) must use.
 * Alphabetical sorts by
 * `sortTitle` so a manual title override is respected (the server falls
 * back to `title`); `recently_added` is the server's recently-added order,
 * not metadata-row `createdAt`.
 */
describe("COLLECTION_ITEMS_SORT", () => {
	test("maps every sort mode to its server sortBy/sortOrder", () => {
		expect(COLLECTION_ITEMS_SORT).toEqual({
			release_date: { sortBy: "releaseDate", sortOrder: "asc" },
			manual: { sortBy: "collectionOrder", sortOrder: "asc" },
			alphabetical: { sortBy: "sortTitle", sortOrder: "asc" },
			recently_added: { sortBy: "recentlyAdded", sortOrder: "desc" },
		});
	});

	test("covers exactly the four collection sort modes", () => {
		expect(Object.keys(COLLECTION_ITEMS_SORT).toSorted()).toEqual(["alphabetical", "manual", "recently_added", "release_date"]);
	});
});
