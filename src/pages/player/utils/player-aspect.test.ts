import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { ASPECT_MODE_CLASSES, aspectModeClass } from "@/pages/player/utils/player-aspect";
import { getStoredAspectMode, storeAspectMode } from "@/pages/player/utils/player-preferences.storage";

const STORAGE_KEY = "reelvault:player:aspectMode";
const store = new Map<string, string>();
const originalWindow = globalThis.window;
const originalLocalStorage = globalThis.localStorage;

beforeEach(() => {
	store.clear();
	globalThis.window = {} as unknown as Window & typeof globalThis;
	globalThis.localStorage = {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => store.set(key, value),
		removeItem: (key: string) => store.delete(key),
	} as unknown as Storage;
});

afterEach(() => {
	globalThis.window = originalWindow;
	globalThis.localStorage = originalLocalStorage;
});

describe("video aspect mode", () => {
	test("fit is the default and never crops", () => {
		expect(getStoredAspectMode()).toBe("fit");
		expect(aspectModeClass("fit")).toBe("object-contain");
	});

	test("each explicit mode maps to its own CSS token", () => {
		expect(ASPECT_MODE_CLASSES.fill).toBe("object-cover");
		expect(ASPECT_MODE_CLASSES.stretch).toBe("object-fill");
		expect(ASPECT_MODE_CLASSES.zoom).toBe("object-cover scale-150");
	});

	test("a chosen mode persists", () => {
		storeAspectMode("stretch");

		expect(store.get(STORAGE_KEY)).toBe("stretch");
		expect(getStoredAspectMode()).toBe("stretch");
	});

	test("an unknown stored mode falls back to fit", () => {
		store.set(STORAGE_KEY, "crop");

		expect(getStoredAspectMode()).toBe("fit");
	});
});
