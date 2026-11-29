import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { getStoredSeekStep, storeSeekStep } from "@/pages/player/utils/player-preferences.storage";
import { resolveSeekTarget } from "@/pages/player/utils/player-seek-step";

const STORAGE_KEY = "reelvault:player:seekStep";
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

describe("seek step", () => {
	test("15-second steps move by exactly 15 seconds in both directions", () => {
		expect(resolveSeekTarget(100, 15, -1)).toBe(85);
		expect(resolveSeekTarget(100, 15, 1)).toBe(115);
	});

	test("30-second steps move by exactly 30 seconds in both directions", () => {
		expect(resolveSeekTarget(100, 30, -1)).toBe(70);
		expect(resolveSeekTarget(100, 30, 1)).toBe(130);
	});

	test("steps are clamped to the start and the media duration", () => {
		expect(resolveSeekTarget(8, 30, -1)).toBe(0);
		expect(resolveSeekTarget(118, 30, 1, 120)).toBe(120);
	});
});

describe("stored seek step", () => {
	test("defaults to 15 seconds", () => {
		expect(getStoredSeekStep()).toBe(15);
	});

	test("a stored 30-second preference survives a read", () => {
		storeSeekStep(30);

		expect(store.get(STORAGE_KEY)).toBe("30");
		expect(getStoredSeekStep()).toBe(30);
	});

	test("an unknown stored value falls back to 15 seconds", () => {
		store.set(STORAGE_KEY, "45");

		expect(getStoredSeekStep()).toBe(15);
	});
});
