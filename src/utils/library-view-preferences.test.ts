import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import { buildLibraryRequestParams } from "@/client/hooks/use-library-metadata";
import {
	DEFAULT_LIBRARY_VIEW_PREFERENCES,
	defaultTypeForLibrary,
	getLibraryViewPreferences,
	isDefaultLibraryViewPreferences,
	parseLibraryViewPreferences,
	resetLibraryViewPreferences,
	setLibraryViewPreferences,
} from "@/utils/library-view-preferences";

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

describe("profile library view preferences", () => {
	test("stored values are validated field by field", () => {
		const parsed = parseLibraryViewPreferences(
			'{"view":"bogus","cardSize":"large","defaultFilters":{"type":"tv_show","genreIds":["12","12",9],"sortBy":"popularity","sortOrder":"sideways"}}',
		);

		expect(parsed.view).toBe("grid");
		expect(parsed.cardSize).toBe("large");
		expect(parsed.defaultFilters).toEqual({ type: "tv_show", genreIds: ["12"], sortBy: "popularity", sortOrder: "asc" });
		expect(parseLibraryViewPreferences("not json")).toEqual(DEFAULT_LIBRARY_VIEW_PREFERENCES);
		expect(parseLibraryViewPreferences(null)).toEqual(DEFAULT_LIBRARY_VIEW_PREFERENCES);
	});

	test("preferences persist per profile and reset restores the defaults", () => {
		const changed = {
			...DEFAULT_LIBRARY_VIEW_PREFERENCES,
			view: "list" as const,
			defaultFilters: { ...DEFAULT_LIBRARY_VIEW_PREFERENCES.defaultFilters, genreIds: ["7"], sortBy: "recentlyAdded" as const },
		};

		setLibraryViewPreferences("profile-a", changed);
		expect(getLibraryViewPreferences("profile-a")).toEqual(changed);
		expect(isDefaultLibraryViewPreferences(changed)).toBe(false);
		expect(getLibraryViewPreferences("profile-b")).toEqual(DEFAULT_LIBRARY_VIEW_PREFERENCES);

		resetLibraryViewPreferences("profile-a");
		expect(getLibraryViewPreferences("profile-a")).toEqual(DEFAULT_LIBRARY_VIEW_PREFERENCES);
		expect(isDefaultLibraryViewPreferences(getLibraryViewPreferences("profile-a"))).toBe(true);
	});

	test("a default type only narrows the library of the matching kind", () => {
		expect(defaultTypeForLibrary("movie", "movie")).toBe("movie");
		expect(defaultTypeForLibrary("movie", "tv_show")).toBeUndefined();
		expect(defaultTypeForLibrary("all", "movie")).toBeUndefined();
	});

	test("the library query still receives server filters, sorting and paging", () => {
		const params = buildLibraryRequestParams("library-1", "movie", 2, 40, {
			type: "movie",
			genreIds: "7,9",
			sortBy: "recentlyAdded",
			sortOrder: "desc",
		});

		expect(params).toMatchObject({
			libraryIds: "library-1",
			type: "movie",
			page: 2,
			limit: 40,
			genreIds: "7,9",
			sortBy: "recentlyAdded",
			sortOrder: "desc",
		});
		expect(buildLibraryRequestParams("library-1", "tv_show", 1, 40, {}).type).toBe("tv_show");
	});
});
