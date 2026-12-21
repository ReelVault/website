import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { getStoredTimeLabels, storeTimeLabels } from "@/pages/player/utils/player-preferences.storage";
import { DEFAULT_TIME_LABELS, TIME_LABEL_SLOTS, timeLabelSegments } from "@/pages/player/utils/player-time-labels";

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
	storeTimeLabels(DEFAULT_TIME_LABELS);
});

afterEach(() => {
	globalThis.window = originalWindow;
	globalThis.localStorage = originalLocalStorage;
});

describe("time label preference", () => {
	test("defaults to elapsed, total and end time", () => {
		expect(DEFAULT_TIME_LABELS).toEqual({ elapsed: true, remaining: false, total: true, end: true });
		expect(getStoredTimeLabels()).toEqual(DEFAULT_TIME_LABELS);
	});

	test("stores each slot independently and keeps a stable snapshot", () => {
		storeTimeLabels({ elapsed: false, remaining: true, total: false, end: false });

		expect(getStoredTimeLabels()).toEqual({ elapsed: false, remaining: true, total: false, end: false });
		expect(getStoredTimeLabels()).toBe(getStoredTimeLabels());
	});

	test("corrupt stored JSON falls back to defaults", () => {
		store.set("reelvault:player:timeLabels", "{broken");
		expect(getStoredTimeLabels()).toEqual(DEFAULT_TIME_LABELS);
	});
});

describe("time label slots", () => {
	test("renders enabled slots in a fixed order", () => {
		const segments = timeLabelSegments({ elapsed: true, remaining: true, total: true, end: true }, 65, 3725, "14:30");

		expect(segments.map((segment) => segment.slot)).toEqual([...TIME_LABEL_SLOTS]);
		expect(segments.map((segment) => segment.text)).toEqual(["0:01:05", "1:01:00", "1:02:05", "14:30"]);
	});

	test("disabled slots disappear without reordering the rest", () => {
		const segments = timeLabelSegments({ elapsed: false, remaining: true, total: false, end: false }, 65, 3725, "14:30");

		expect(segments).toEqual([{ slot: "remaining", text: "1:01:00" }]);
		expect(timeLabelSegments({ elapsed: false, remaining: false, total: false, end: false }, 65, 3725, "14:30")).toEqual([]);
	});

	test("remaining time never goes negative past the end", () => {
		const segments = timeLabelSegments({ ...DEFAULT_TIME_LABELS, remaining: true }, 4000, 3725, "14:30");

		expect(segments.find((segment) => segment.slot === "remaining")?.text).toBe("0:00:00");
	});
});
