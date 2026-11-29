/** Subtitle timing is saved in milliseconds by the server; the player shifts cue rendering by its value. */
export const SUBTITLE_DELAY_STEP_MS = 500;
export const SUBTITLE_DELAY_MIN_MS = -10_000;
export const SUBTITLE_DELAY_MAX_MS = 10_000;

export type SubtitleDelayScope = "file" | "series";

export interface SubtitleDelayTarget {
	scope: SubtitleDelayScope;
	id: string;
}

export interface SubtitleDelayRequest extends SubtitleDelayTarget {
	/** A null delay is a reset: the server removes the override for this scope. */
	delayMs: number | null;
}

/** The display value stays in sync with the request: milliseconds for the server, seconds for the viewer. */
export function formatSubtitleDelaySeconds(delayMs: number): string {
	const seconds = Math.abs(delayMs) / 1000;
	if (delayMs > 0) return `+${seconds}s`;
	if (delayMs < 0) return `-${seconds}s`;

	return `${seconds}s`;
}

export function clampSubtitleDelayMs(delayMs: number): number {
	return Math.min(SUBTITLE_DELAY_MAX_MS, Math.max(SUBTITLE_DELAY_MIN_MS, delayMs));
}

export function adjustSubtitleDelayMs(delayMs: number, deltaMs: number): number {
	return clampSubtitleDelayMs(delayMs + deltaMs);
}

/** A file save writes only this media file; a series save is inherited by its other files. */
export function buildSubtitleDelayRequest(target: SubtitleDelayTarget, delayMs: number | null): SubtitleDelayRequest {
	return { ...target, delayMs: delayMs === null ? null : clampSubtitleDelayMs(delayMs) };
}
