import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import {
	applyLibraryOrder,
	getLibraryOrder,
	moveLibrary,
	parseLibraryOrder,
	resetLibraryOrder,
	setLibraryOrder,
} from "@/utils/library-order-preferences";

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

const SERVER_LIBRARIES = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("per-profile library order", () => {
	test("stored ids are validated and de-duplicated", () => {
		expect(parseLibraryOrder('["b","a","b",4]')).toEqual(["b", "a"]);
		expect(parseLibraryOrder("not json")).toEqual([]);
		expect(parseLibraryOrder(null)).toEqual([]);
	});

	test("unknown ids keep their server position", () => {
		const libraries = applyLibraryOrder(["c"], SERVER_LIBRARIES);

		expect(libraries.map((library) => library.id)).toEqual(["c", "a", "b"]);
		expect(applyLibraryOrder(["deleted"], SERVER_LIBRARIES).map((library) => library.id)).toEqual(["a", "b", "c"]);
	});

	test("moving swaps with the neighbour and never leaves the list", () => {
		expect(moveLibrary(["a", "b", "c"], SERVER_LIBRARIES, "b", -1)).toEqual(["b", "a", "c"]);
		expect(moveLibrary([], SERVER_LIBRARIES, "a", -1)).toEqual(["a", "b", "c"]);
		expect(moveLibrary(["a", "b", "c"], SERVER_LIBRARIES, "a", -1)).toEqual(["a", "b", "c"]);
		expect(moveLibrary(["a", "b", "c"], SERVER_LIBRARIES, "c", 1)).toEqual(["a", "b", "c"]);
	});

	test("order persists per profile and reset restores the server order", () => {
		setLibraryOrder("profile-a", ["c", "b", "a"]);
		expect(getLibraryOrder("profile-a")).toEqual(["c", "b", "a"]);
		expect(getLibraryOrder("profile-b")).toEqual([]);

		resetLibraryOrder("profile-a");
		expect(getLibraryOrder("profile-a")).toEqual([]);
		expect(applyLibraryOrder(getLibraryOrder("profile-a"), SERVER_LIBRARIES)).toEqual(SERVER_LIBRARIES);
	});
});
