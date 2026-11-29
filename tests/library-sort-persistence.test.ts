import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { renderHook } from "@testing-library/react";
import { ensureDom, unregisterDom } from "./ui/register-dom";

/** Sorting chosen in a library becomes the profile's default for the next library. */

beforeAll(() => ensureDom());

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

let currentSearch: Record<string, unknown> = {};

await mock.module("@tanstack/react-router", () => ({
	useLocation: () => ({ search: currentSearch }),
	useNavigate: () => () => undefined,
}));
await mock.module("@/client/hooks/use-library-metadata", () => ({ useLibraryGenres: () => ({ data: { data: [] } }) }));
await mock.module("@/client/hooks/use-metadata-facets", () => ({ useMetadataFacets: () => ({ data: undefined }) }));
await mock.module("@/client/hooks/use-current-profile", () => ({ useCurrentUser: () => ({ profile: { id: "profile-1" } }) }));

const { setLibraryViewSort, getLibraryViewPreferences, resetLibraryViewPreferences } = await import("@/utils/library-view-preferences");
const { useLibraryLogic } = await import("@/pages/web/_libraries/components/use-library-logic");

afterEach(() => {
	values.clear();
	currentSearch = {};
});

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	Reflect.deleteProperty(globalThis, "localStorage");
	unregisterDom();
});

describe("last sorting per profile", () => {
	test("a sort change persists both fields without dropping other view preferences", () => {
		setLibraryViewSort("profile-1", { sortBy: "recentlyAdded" });
		setLibraryViewSort("profile-1", { sortOrder: "desc" });

		const stored = getLibraryViewPreferences("profile-1");
		expect(stored.defaultFilters.sortBy).toBe("recentlyAdded");
		expect(stored.defaultFilters.sortOrder).toBe("desc");
		expect(stored.defaultFilters.type).toBe("all");
		expect(stored.defaultFilters.genreIds).toEqual([]);
		expect(stored.view).toBe("grid");
		expect(getLibraryViewPreferences("profile-2").defaultFilters.sortBy).toBe("title");
	});

	test("the next library opens with the remembered sorting", () => {
		setLibraryViewSort("profile-1", { sortBy: "popularity", sortOrder: "desc" });

		const { result } = renderHook(() => useLibraryLogic("library-1", "movie"));

		expect(result.current.state.sortBy).toBe("popularity");
		expect(result.current.state.sortOrder).toBe("desc");
		expect(result.current.filters.sortBy).toBe("popularity");
		expect(result.current.filters.sortOrder).toBe("desc");
	});

	test("an explicit URL sort still wins over the remembered default", () => {
		setLibraryViewSort("profile-1", { sortBy: "popularity", sortOrder: "desc" });
		currentSearch = { sortBy: "title", sortOrder: "asc" };

		const { result } = renderHook(() => useLibraryLogic("library-2", "tv_show"));

		expect(result.current.state.sortBy).toBe("title");
		expect(result.current.state.sortOrder).toBe("asc");
	});

	test("resetting view preferences restores the plain defaults", () => {
		setLibraryViewSort("profile-1", { sortBy: "updatedAt", sortOrder: "desc" });
		resetLibraryViewPreferences("profile-1");

		expect(getLibraryViewPreferences("profile-1").defaultFilters.sortBy).toBe("title");
		expect(getLibraryViewPreferences("profile-1").defaultFilters.sortOrder).toBe("asc");
	});
});
