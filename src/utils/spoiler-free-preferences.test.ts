import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import { getSpoilerFree, setSpoilerFree } from "@/utils/spoiler-free-preferences";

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

describe("spoiler-free preference", () => {
	test("the toggle persists across reads and stays scoped to the profile", () => {
		expect(getSpoilerFree("profile-a")).toBe(false);

		setSpoilerFree("profile-a", true);
		// A fresh read simulates remounting a page after the toggle was saved.
		expect(getSpoilerFree("profile-a")).toBe(true);
		expect(getSpoilerFree("profile-b")).toBe(false);

		setSpoilerFree("profile-a", false);
		expect(getSpoilerFree("profile-a")).toBe(false);
	});
});
