import { describe, expect, test } from "bun:test";

import { USER_NAV_ITEMS } from "./user-sidebar-items";

/**
 * The sidebar (and the command palette, which reuses these items) filters by
 * the server's navigation ids, so the `/remote` entry must carry the
 * `remote` route id — without it `isNavigationEntryVisible` treats the entry
 * as unmapped and it stays visible even when the server hides remote.
 */
describe("user sidebar navigation ids", () => {
	test("maps the remote entry to the server's remote navigation id", () => {
		const remote = USER_NAV_ITEMS.find((item) => item.href === "/remote");
		expect(remote?.routeId).toBe("remote");
	});

	test("keeps the browser hidden-pages preference id for remote", () => {
		const remote = USER_NAV_ITEMS.find((item) => item.href === "/remote");
		expect(remote?.pageId).toBe("remote");
	});
});
