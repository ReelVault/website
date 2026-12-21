import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import type { MediaFileChapter } from "@reelvault/sdk/client";

import {
	DEFAULT_TV_SEEK_MODE,
	getStoredSeekStep,
	getStoredTvSeekMode,
	storeSeekStep,
	storeTvSeekMode,
} from "@/pages/player/utils/player-preferences.storage";
import { resolveSeekTarget, resolveTvSeekTarget } from "@/pages/player/utils/player-seek-step";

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

describe("player-tv-seek", () => {
	const chapters: MediaFileChapter[] = [
		{ id: "c1", title: "One", startSeconds: 0, endSeconds: 30, index: 0 },
		{ id: "c2", title: "Two", startSeconds: 30, endSeconds: 60, index: 1 },
		{ id: "c3", title: "Three", startSeconds: 60, endSeconds: 90, index: 2 },
	];

	describe("TV seek preference", () => {
		test("defaults to thirty seconds and round-trips each mode", () => {
			expect(DEFAULT_TV_SEEK_MODE).toBe(30);
			expect(getStoredTvSeekMode()).toBe(30);

			for (const mode of [10, 30, 60, "chapter"] as const) {
				storeTvSeekMode(mode);
				expect(getStoredTvSeekMode()).toBe(mode);
				expect(store.get("reelvault:player:tvSeekMode")).toBe(String(mode));
			}
		});

		test("an unknown stored value falls back to thirty seconds", () => {
			store.set("reelvault:player:tvSeekMode", "45");
			expect(getStoredTvSeekMode()).toBe(30);
		});
	});

	describe("TV relative seek steps", () => {
		test("10/30/60-second modes use their own step in both directions", () => {
			expect(resolveTvSeekTarget([], 100, 10, -1)).toBe(90);
			expect(resolveTvSeekTarget([], 100, 30, -1)).toBe(70);
			expect(resolveTvSeekTarget([], 100, 60, 1)).toBe(160);
		});

		test("steps clamp to the start and duration", () => {
			expect(resolveTvSeekTarget([], 5, 60, -1)).toBe(0);
			expect(resolveTvSeekTarget([], 100, 60, 1, 120)).toBe(120);
		});

		test("chapter mode moves one chapter per press", () => {
			expect(resolveTvSeekTarget(chapters, 40, "chapter", 1)).toBe(60);
			expect(resolveTvSeekTarget(chapters, 40, "chapter", -1)).toBe(30);
			expect(resolveTvSeekTarget(chapters, 5, "chapter", -1)).toBe(0);
			expect(resolveTvSeekTarget(chapters, 0, "chapter", -1)).toBeNull();
			expect(resolveTvSeekTarget([], 40, "chapter", 1)).toBeNull();
		});

		test("the desktop keyboard step is unchanged by the TV mode", () => {
			expect(resolveSeekTarget(40, 15, 1)).toBe(55);
			expect(resolveSeekTarget(40, 30, -1)).toBe(10);
		});
	});
});
