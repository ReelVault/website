import { describe, expect, test } from "bun:test";

import { isNavigationEntryVisible } from "@/utils/viewer-navigation";

const OFFERED = { admin: [], user: ["my", "downloads"], hidden: [], pluginPages: [] };
const POLICY_HIDDEN = { admin: [], user: ["my"], hidden: ["downloads"], pluginPages: [] };
const IN_BOTH_LISTS = { admin: [], user: ["my", "downloads"], hidden: ["downloads"], pluginPages: [] };
const NOT_OFFERED = { admin: [], user: ["my"], hidden: [], pluginPages: [] };

describe("downloads navigation visibility", () => {
	test("shows downloads when the server offers it in navigation.user", () => {
		expect(isNavigationEntryVisible(OFFERED, "user", "downloads")).toBe(true);
	});

	test("hides downloads when the server lists it in navigation.hidden", () => {
		expect(isNavigationEntryVisible(POLICY_HIDDEN, "user", "downloads")).toBe(false);
		expect(isNavigationEntryVisible(IN_BOTH_LISTS, "user", "downloads")).toBe(false);
	});

	test("hides downloads when the server does not offer it at all", () => {
		expect(isNavigationEntryVisible(NOT_OFFERED, "user", "downloads")).toBe(false);
	});

	test("keeps downloads visible while navigation is unavailable (offline fallback)", () => {
		expect(isNavigationEntryVisible(null, "user", "downloads")).toBe(true);
	});

	test("keeps unmapped entries visible regardless of navigation", () => {
		expect(isNavigationEntryVisible(OFFERED, "user")).toBe(true);
		expect(isNavigationEntryVisible(null, "user")).toBe(true);
	});
});
