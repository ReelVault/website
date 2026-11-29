import type { SeekStep } from "./player-preferences.storage";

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
