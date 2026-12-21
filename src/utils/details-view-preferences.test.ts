import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import {
	DEFAULT_DETAILS_VIEW_PREFERENCES,
	getDetailsViewPreferences,
	isDetailsSectionVisible,
	moveDetailsMetaChip,
	parseDetailsViewPreferences,
	resetDetailsViewPreferences,
	serializeDetailsViewPreferences,
	setDetailsViewPreferences,
	toggleDetailsSection,
} from "@/utils/details-view-preferences";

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

describe("details page layout preferences", () => {
	test("a hidden section is absent from the visible set", () => {
		const hidden = toggleDetailsSection(DEFAULT_DETAILS_VIEW_PREFERENCES, "cast");

		expect(isDetailsSectionVisible(hidden, "cast")).toBe(false);
		expect(isDetailsSectionVisible(hidden, "history")).toBe(true);
		expect(hidden.hiddenSections).toEqual(["cast"]);
	});

	test("meta chips follow the stored order", () => {
		const moved = moveDetailsMetaChip(DEFAULT_DETAILS_VIEW_PREFERENCES, "versions", -1);

		expect(moved.metaOrder).toEqual(["year", "versions", "genres"]);
		expect(moveDetailsMetaChip(DEFAULT_DETAILS_VIEW_PREFERENCES, "year", -1).metaOrder).toEqual(["year", "genres", "versions"]);
	});

	test("stored values are validated and completed", () => {
		const parsed = parseDetailsViewPreferences('{"hiddenSections":["cast","cast","bogus"],"metaOrder":["genres","nope","genres"]}');

		expect(parsed.hiddenSections).toEqual(["cast"]);
		expect(parsed.metaOrder).toEqual(["genres", "year", "versions"]);
		expect(parseDetailsViewPreferences("not json")).toEqual(DEFAULT_DETAILS_VIEW_PREFERENCES);
		expect(parseDetailsViewPreferences(null).metaOrder).toEqual(["year", "genres", "versions"]);
	});

	test("reset restores the default layout", () => {
		const changed = toggleDetailsSection(moveDetailsMetaChip(DEFAULT_DETAILS_VIEW_PREFERENCES, "versions", -1), "similar");

		setDetailsViewPreferences("profile-a", changed);
		expect(getDetailsViewPreferences("profile-a")).toEqual(changed);

		resetDetailsViewPreferences("profile-a");
		expect(getDetailsViewPreferences("profile-a")).toEqual(DEFAULT_DETAILS_VIEW_PREFERENCES);
		expect(serializeDetailsViewPreferences(getDetailsViewPreferences("profile-a"))).toBe(
			serializeDetailsViewPreferences(DEFAULT_DETAILS_VIEW_PREFERENCES),
		);
	});

	test("preferences persist across reads and stay scoped to the profile", () => {
		const changed = toggleDetailsSection(DEFAULT_DETAILS_VIEW_PREFERENCES, "technicalInfo");

		setDetailsViewPreferences("profile-a", changed);
		// A fresh read simulates mounting the details page again.
		expect(getDetailsViewPreferences("profile-a")).toEqual(changed);
		expect(getDetailsViewPreferences("profile-b")).toEqual(DEFAULT_DETAILS_VIEW_PREFERENCES);
	});
});
