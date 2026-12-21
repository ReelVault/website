import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import type { MediaFileChapter } from "@reelvault/sdk/client";

import {
	activeChapterIndex,
	chapterThumbnailTimes,
	MAX_CHAPTER_THUMBNAILS,
	resolveChapterSeekTarget,
} from "@/pages/player/utils/player-chapters";
import {
	DEFAULT_CHAPTER_THUMBNAIL_INTERVAL,
	getStoredChapterThumbnailInterval,
	storeChapterThumbnailInterval,
} from "@/pages/player/utils/player-preferences.storage";

const chapters: MediaFileChapter[] = [
	{ id: "c1", title: "Cold open", startSeconds: 0, endSeconds: 30, index: 0 },
	{ id: "c2", title: null, startSeconds: 30, endSeconds: 90, index: 1 },
	{ id: "c3", title: "Credits", startSeconds: 90, endSeconds: 120, index: 2 },
];

describe("active chapter", () => {
	test("uses playback order and treats chapter starts as the new boundary", () => {
		expect(activeChapterIndex(chapters, 0)).toBe(0);
		expect(activeChapterIndex(chapters, 29.9)).toBe(0);
		expect(activeChapterIndex(chapters, 30)).toBe(1);
		expect(activeChapterIndex(chapters, 90)).toBe(2);
	});

	test("no chapters or a time before the first chapter has no active chapter", () => {
		expect(activeChapterIndex([], 10)).toBe(-1);
		expect(activeChapterIndex(chapters, -1)).toBe(-1);
	});

	test("a playhead past the last chapter's end stays in the last chapter", () => {
		expect(activeChapterIndex(chapters, 121)).toBe(2);
	});
});

describe("chapter seek targets", () => {
	test("forward moves to the next chapter start, never past the last one", () => {
		expect(resolveChapterSeekTarget(chapters, 10, 1)).toBe(30);
		expect(resolveChapterSeekTarget(chapters, 40, 1)).toBe(90);
		expect(resolveChapterSeekTarget(chapters, 100, 1)).toBeNull();
	});

	test("backward returns to the current chapter start before the previous chapter", () => {
		expect(resolveChapterSeekTarget(chapters, 40, -1)).toBe(30);
		expect(resolveChapterSeekTarget(chapters, 31, -1)).toBe(30);
		expect(resolveChapterSeekTarget(chapters, 30, -1)).toBe(0);
	});

	test("edges and empty chapter lists have no target", () => {
		expect(resolveChapterSeekTarget(chapters, 5, -1)).toBe(0);
		expect(resolveChapterSeekTarget(chapters, 0, -1)).toBeNull();
		expect(resolveChapterSeekTarget(chapters, -1, 1)).toBe(0);
		expect(resolveChapterSeekTarget([], 40, 1)).toBeNull();
		expect(resolveChapterSeekTarget([], 40, -1)).toBeNull();
	});
});

describe("player-chapter-thumbnails", () => {
	const store = new Map<string, string>();
	const originalWindow = globalThis.window;
	const originalLocalStorage = globalThis.localStorage;

	const thumbnailChapters: MediaFileChapter[] = [
		{ id: "c1", title: "One", startSeconds: 0, endSeconds: 300, index: 0 },
		{ id: "c2", title: "Two", startSeconds: 300, endSeconds: 600, index: 1 },
	];

	const countSamples = (interval: 0 | 5 | 10 | 30) =>
		chapterThumbnailTimes(thumbnailChapters, interval).flatMap((entry) => entry.times).length;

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
			expect(chapterThumbnailTimes(thumbnailChapters, 0)).toEqual([]);
		});

		test("a wider interval schedules fewer sprites", () => {
			const shortChapters: MediaFileChapter[] = [
				{ id: "a", title: "A", startSeconds: 0, endSeconds: 90, index: 0 },
				{ id: "b", title: "B", startSeconds: 90, endSeconds: 180, index: 1 },
			];
			const count = (interval: 0 | 5 | 10 | 30) => chapterThumbnailTimes(shortChapters, interval).flatMap((entry) => entry.times).length;

			expect(count(5)).toBe(24);
			expect(count(10)).toBe(18);
			expect(count(30)).toBe(6);
		});

		test("a long title never exceeds the global sprite cap", () => {
			const longChapters: MediaFileChapter[] = [{ id: "long", title: "Long", startSeconds: 0, endSeconds: 100_000, index: 0 }];
			const samples = chapterThumbnailTimes(longChapters, 5).flatMap((entry) => entry.times);

			expect(samples.length).toBe(MAX_CHAPTER_THUMBNAILS);
		});

		test("samples stay inside their chapter and keep server order", () => {
			const samples = chapterThumbnailTimes(thumbnailChapters, 30);

			expect(samples.map((entry) => entry.chapterId)).toEqual(["c1", "c2"]);
			expect(samples[0]?.times.slice(0, 3)).toEqual([0, 30, 60]);
			expect(samples[1]?.times.every((time) => time >= 300 && time < 600)).toBe(true);
		});
	});
});
