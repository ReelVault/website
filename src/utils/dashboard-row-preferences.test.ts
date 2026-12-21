import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import {
	DEFAULT_DASHBOARD_ROW_PREFERENCES,
	getDashboardRowPreferences,
	isDefaultDashboardRowPreferences,
	moveDashboardRow,
	parseDashboardRowPreferences,
	resetDashboardRowPreferences,
	setDashboardRowPreferences,
	toggleDashboardRow,
} from "@/utils/dashboard-row-preferences";

const values = new Map<string, string>();
const storage: Storage = {
	get length() {
		return values.size;
	},
	clear: () => values.clear(),
	getItem: (key) => values.get(key) ?? null,
	key: (index) => [...values.keys()][index] ?? null,
	removeItem: (key) => {
		values.delete(key);
	},
	setItem: (key, value) => {
		values.set(key, value);
	},
};

beforeAll(() => {
	Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
});

afterAll(() => {
	Reflect.deleteProperty(globalThis, "localStorage");
});

describe("home row preferences", () => {
	test("stored rows are validated and completed", () => {
		const parsed = parseDashboardRowPreferences('{"hidden":["popular","popular","bogus"],"order":["lastAdded","nope","lastAdded"]}');

		expect(parsed.hidden).toEqual(["popular"]);
		expect(parsed.order).toEqual(["lastAdded", "continueWatching", "recommendations", "popular"]);
		expect(parseDashboardRowPreferences("not json")).toEqual(DEFAULT_DASHBOARD_ROW_PREFERENCES);
		expect(parseDashboardRowPreferences(null)).toEqual(DEFAULT_DASHBOARD_ROW_PREFERENCES);
	});

	test("visibility and order are independent", () => {
		const hidden = toggleDashboardRow(DEFAULT_DASHBOARD_ROW_PREFERENCES, "popular");
		const reordered = moveDashboardRow(hidden, "lastAdded", -1);

		expect(hidden.hidden).toEqual(["popular"]);
		expect(reordered.order).toEqual(["continueWatching", "recommendations", "lastAdded", "popular"]);
		expect(moveDashboardRow(DEFAULT_DASHBOARD_ROW_PREFERENCES, "continueWatching", -1)).toEqual(DEFAULT_DASHBOARD_ROW_PREFERENCES);
	});

	test("preferences persist per profile and reset restores the default layout", () => {
		const changed = moveDashboardRow(toggleDashboardRow(DEFAULT_DASHBOARD_ROW_PREFERENCES, "recommendations"), "popular", -1);

		setDashboardRowPreferences("profile-a", changed);
		expect(getDashboardRowPreferences("profile-a")).toEqual(changed);
		expect(isDefaultDashboardRowPreferences(changed)).toBe(false);
		expect(getDashboardRowPreferences("profile-b")).toEqual(DEFAULT_DASHBOARD_ROW_PREFERENCES);

		resetDashboardRowPreferences("profile-a");
		expect(getDashboardRowPreferences("profile-a")).toEqual(DEFAULT_DASHBOARD_ROW_PREFERENCES);
		expect(isDefaultDashboardRowPreferences(getDashboardRowPreferences("profile-a"))).toBe(true);
	});
});
