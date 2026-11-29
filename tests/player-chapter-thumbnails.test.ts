import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import { chapterThumbnailTimes, MAX_CHAPTER_THUMBNAILS } from "@/pages/player/utils/player-chapters";
import {
	DEFAULT_CHAPTER_THUMBNAIL_INTERVAL,
	getStoredChapterThumbnailInterval,
	storeChapterThumbnailInterval,
} from "@/pages/player/utils/player-preferences.storage";

const store = new Map<string, string>();
const originalWindow = globalThis.window;
const originalLocalStorage = globalThis.localStorage;

const chapters: MediaFileChapter[] = [
	{ id: "c1", title: "One", startSeconds: 0, endSeconds: 300, index: 0 },
	{ id: "c2", title: "Two", startSeconds: 300, endSeconds: 600, index: 1 },
];

const countSamples = (interval: 0 | 5 | 10 | 30) => chapterThumbnailTimes(chapters, interval).flatMap((entry) => entry.times).length;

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

describe("chapter thumbnail interval storage", () => {
	test("defaults to ten seconds", () => {
		expect(DEFAULT_CHAPTER_THUMBNAIL_INTERVAL).toBe(10);
		expect(getStoredChapterThumbnailInterval("profile-1")).toBe(10);
	});

	test("persists per profile and ignores values outside the option set", () => {
		storeChapterThumbnailInterval(30, "profile-1");

		expect(getStoredChapterThumbnailInterval("profile-1")).toBe(30);
		expect(getStoredChapterThumbnailInterval("profile-2")).toBe(10);

		store.set("reelvault:player:chapterThumbnailInterval:profile-1", "45");
		expect(getStoredChapterThumbnailInterval("profile-1")).toBe(10);
	});

	test("off is stored as zero and survives a read", () => {
		storeChapterThumbnailInterval(0, "profile-1");
		expect(getStoredChapterThumbnailInterval("profile-1")).toBe(0);
	});
});

describe("chapter thumbnail request cap", () => {
	test("off schedules no thumbnails", () => {
		expect(countSamples(0)).toBe(0);
		expect(chapterThumbnailTimes(chapters, 0)).toEqual([]);
	});

	test("a wider interval schedules fewer sprites", () => {
		const shortChapters: MediaFileChapter[] = [
			{ id: "a", title: "A", startSeconds: 0, endSeconds: 90, index: 0 },
			{ id: "b", title: "B", startSeconds: 90, endSeconds: 180, index: 1 },
		];
		const count = (interval: 0 | 5 | 10 | 30) => chapterThumbnailTimes(shortChapters, interval).flatMap((entry) => entry.times).length;

		expect(count(5)).toBeGreaterThan(count(10));
		expect(count(10)).toBeGreaterThan(count(30));
	});

	test("a long title never exceeds the global sprite cap", () => {
		const longChapters: MediaFileChapter[] = [{ id: "long", title: "Long", startSeconds: 0, endSeconds: 100_000, index: 0 }];
		const samples = chapterThumbnailTimes(longChapters, 5).flatMap((entry) => entry.times);

		expect(samples.length).toBe(MAX_CHAPTER_THUMBNAILS);
	});

	test("samples stay inside their chapter and keep server order", () => {
		const samples = chapterThumbnailTimes(chapters, 30);

		expect(samples.map((entry) => entry.chapterId)).toEqual(["c1", "c2"]);
		expect(samples[0]?.times.slice(0, 3)).toEqual([0, 30, 60]);
		expect(samples[1]?.times.every((time) => time >= 300 && time < 600)).toBe(true);
	});
});
