import { expect, test } from "bun:test";
import { watchedPercent } from "./hero-progress";

test("a finished title fills the whole indicator", () => {
	expect(watchedPercent({ status: "watched", progressPercent: null })).toBe(100);
});

test("an in-progress title fills the watched share", () => {
	expect(watchedPercent({ status: "in_progress", progressPercent: 42 })).toBe(42);
});

test("an unwatched or unknown progress leaves the indicator empty", () => {
	expect(watchedPercent({ status: "unwatched", progressPercent: null })).toBe(0);
	expect(watchedPercent({ status: "in_progress", progressPercent: null })).toBe(0);
});

test("percentages are clamped to the track", () => {
	expect(watchedPercent({ status: "in_progress", progressPercent: -10 })).toBe(0);
	expect(watchedPercent({ status: "in_progress", progressPercent: 140 })).toBe(100);
});
