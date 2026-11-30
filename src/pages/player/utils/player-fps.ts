import { toSorted } from "@/utils/compat";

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

const COMMON_REFRESH_RATES = [24, 25, 30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 240];

/** Median rAF interval → a known display refresh rate; unknown when samples are too noisy. */
export function estimateRefreshRate(frameDeltasMs: readonly number[]): number | undefined {
	const deltas = toSorted(
		frameDeltasMs.filter((delta) => Number.isFinite(delta) && delta > 0),
		(a, b) => a - b,
	);
	if (deltas.length < 5) return undefined;

	const middle = Math.floor(deltas.length / 2);
	const median = deltas.length % 2 === 0 ? ((deltas[middle - 1] ?? 0) + (deltas[middle] ?? 0)) / 2 : (deltas[middle] ?? 0);
	if (median <= 0) return undefined;

	const rate = 1000 / median;
	let closest: number | undefined;
	for (const candidate of COMMON_REFRESH_RATES) {
		if (
			Math.abs(candidate - rate) / candidate <= 0.05 &&
			(closest === undefined || Math.abs(candidate - rate) < Math.abs(closest - rate))
		) {
			closest = candidate;
		}
	}

	return closest;
}

/** A cadence mismatch (e.g. 23.976 fps on 60 Hz) repeats frames unevenly. */
export function mayJudder(fps?: number | null, refreshRate?: number | null): boolean {
	if (typeof fps !== "number" || !Number.isFinite(fps) || fps <= 0) return false;
	if (typeof refreshRate !== "number" || !Number.isFinite(refreshRate) || refreshRate <= 0) return false;

	const ratio = refreshRate / fps;
	const nearestMultiple = Math.round(ratio);
	if (nearestMultiple < 1) return false;

	return Math.abs(ratio - nearestMultiple) > 0.01;
}
