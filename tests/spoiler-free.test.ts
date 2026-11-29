import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { isTitleWatched, shouldHideSpoiler } from "@/utils/spoiler-free";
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

describe("spoiler-free rule", () => {
	test("an unwatched title hides the summary when the mode is on", () => {
		expect(shouldHideSpoiler(true, false)).toBe(true);
		expect(shouldHideSpoiler(false, false)).toBe(false);
	});

	test("server watched facts reveal the summary", () => {
		expect(isTitleWatched({ isWatched: true })).toBe(true);
		expect(isTitleWatched({ status: "watched" })).toBe(true);
		expect(isTitleWatched({ completed: true })).toBe(true);
		expect(isTitleWatched({ isWatched: false, status: "in_progress" })).toBe(false);
		expect(shouldHideSpoiler(true, isTitleWatched({ status: "watched" }))).toBe(false);
	});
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
