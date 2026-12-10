/** ffprobe reports frame rates as rationals such as `24000/1001` or `24/1`. */
const FRAME_RATE_RATIO_REGEX = /^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/;

export const FALLBACK_FRAME_FPS = 24;

export function parseFrameRate(value: string | null | undefined): number | undefined {
	if (!value) return undefined;

	const ratio = FRAME_RATE_RATIO_REGEX.exec(value);
	if (ratio) {
		const numerator = Number.parseFloat(ratio[1] ?? "");
		const denominator = Number.parseFloat(ratio[2] ?? "");
		if (!(Number.isFinite(numerator) && Number.isFinite(denominator)) || denominator <= 0) return undefined;

		return numerator / denominator;
	}

	const decimal = Number.parseFloat(value);

	return Number.isFinite(decimal) && decimal > 0 ? decimal : undefined;
}

/**
 * One frame forward/backwards is only meaningful while paused. The media's
 * own fps is used when known; otherwise 1/24 s keeps the step predictable.
 * Playback keeps HLS untouched — the target goes through the normal seek path.
 */
export function frameStepTarget(currentTime: number, direction: -1 | 1, isPaused: boolean, fps?: number | null): number | undefined {
	if (!isPaused) return undefined;

	const rate = typeof fps === "number" && Number.isFinite(fps) && fps > 0 ? fps : FALLBACK_FRAME_FPS;

	return Math.max(0, currentTime + direction / rate);
}

/** Keep fractional rates readable without showing float noise (24000/1001 → 23.976). */
export function formatFps(fps: number): string {
	return String(Math.round(fps * 1000) / 1000);
}
