import type { MediaFileChapter } from "@reelvault/sdk/client";

import type { ChapterThumbnailInterval } from "./player-preferences.storage";

/** Hard ceiling on chapter preview sprites per title, regardless of interval or chapter count. */
export const MAX_CHAPTER_THUMBNAILS = 24;

/**
 * Sample points for chapter previews, grouped by chapter. Trickplay sprites are
 * reused through getThumbnailAt(); sampling at fixed intervals (and capping the
 * total) keeps a long chapter from requesting a sprite on every pointer move.
 */
export function chapterThumbnailTimes(
	chapters: MediaFileChapter[],
	interval: ChapterThumbnailInterval,
): Array<{ chapterId: string; times: number[] }> {
	if (interval <= 0) return [];

	const samples: Array<{ chapterId: string; times: number[] }> = [];
	let remaining = MAX_CHAPTER_THUMBNAILS;
	for (const chapter of chapters) {
		if (remaining <= 0) break;

		const times: number[] = [];
		for (let time = chapter.startSeconds; time < chapter.endSeconds && times.length < remaining; time += interval) {
			times.push(time);
		}
		samples.push({ chapterId: chapter.id, times });
		remaining -= times.length;
	}

	return samples;
}

/** Chapters arrive in playback order from the server; the browser never sorts them. */
export function activeChapterIndex(chapters: MediaFileChapter[], currentTime: number): number {
	for (let index = 0; index < chapters.length; index++) {
		const chapter = chapters[index];
		if (chapter && currentTime >= chapter.startSeconds && currentTime < chapter.endSeconds) return index;
	}

	// The final chapter can run slightly past the container's advertised duration.
	const last = chapters.at(-1);
	if (last && currentTime >= last.startSeconds) return chapters.length - 1;

	return -1;
}

/**
 * D-pad/jump targets for chapter navigation. A backward press inside a chapter
 * first returns to its start; at the very start it moves to the previous one.
 */
export function resolveChapterSeekTarget(chapters: MediaFileChapter[], currentTime: number, direction: -1 | 1): number | null {
	if (chapters.length === 0) return null;

	const index = activeChapterIndex(chapters, currentTime);
	if (index < 0) return direction > 0 ? (chapters[0]?.startSeconds ?? null) : null;

	if (direction < 0) {
		const current = chapters[index];
		if (current && currentTime > current.startSeconds) return current.startSeconds;

		return chapters[index - 1]?.startSeconds ?? null;
	}

	return chapters[index + 1]?.startSeconds ?? null;
}
