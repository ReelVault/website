import { describe, expect, test } from "bun:test";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import { activeChapterIndex, resolveChapterSeekTarget } from "@/pages/player/utils/player-chapters";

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
