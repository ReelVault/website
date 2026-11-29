import type { MediaChapter } from "@/client/chapters-api";

/** Chapters arrive in playback order from the server; the browser never sorts them. */
export function activeChapterIndex(chapters: MediaChapter[], currentTime: number): number {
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
export function resolveChapterSeekTarget(chapters: MediaChapter[], currentTime: number, direction: -1 | 1): number | null {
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
