import type { MediaFileChapter } from "@reelvault/sdk/client";

import { resolveChapterSeekTarget } from "./player-chapters";
import type { SeekStep, TvSeekMode } from "./player-preferences.storage";

/**
 * Seek keys and remote D-pad steps use the stored preference instead of a
 * hardcoded 10 s. The target is an absolute media time; the controller's
 * seek() still owns buffering and HLS handling.
 */
export function resolveSeekTarget(currentTime: number, seekStep: SeekStep, direction: -1 | 1, duration = Number.POSITIVE_INFINITY): number {
	const target = currentTime + direction * seekStep;
	if (direction < 0) return Math.max(0, target);

	return Math.min(duration, target);
}

/** D-pad presses on TV use their own step; keyboard shortcuts keep `SeekStep`. */
export function resolveTvSeekTarget(
	chapters: MediaFileChapter[],
	currentTime: number,
	mode: TvSeekMode,
	direction: -1 | 1,
	duration = Number.POSITIVE_INFINITY,
): number | null {
	if (mode === "chapter") return resolveChapterSeekTarget(chapters, currentTime, direction);

	return Math.max(0, Math.min(duration, currentTime + direction * mode));
}
