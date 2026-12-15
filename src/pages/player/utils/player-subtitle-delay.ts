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

/**
 * A session-only nudge on top of the saved shift, keyed to the file and saved
 * value it was made against: when the server value (or the file) changes, the
 * nudge stops applying by derivation — no effect or render-phase write resets it.
 */
export interface ManualSubtitleOffset {
	mediaFileId: string;
	serverDelayMs: number | undefined;
	deltaSeconds: number;
}

const MAX_DISPLAY_OFFSET_SECONDS = SUBTITLE_DELAY_MAX_MS / 1000;
const MIN_DISPLAY_OFFSET_SECONDS = SUBTITLE_DELAY_MIN_MS / 1000;

/** The shift the subtitle overlay renders with: saved server value plus any still-applicable manual nudge. */
export function resolveDisplaySubtitleOffsetSeconds(input: {
	mediaFileId: string;
	serverDelayMs: number | undefined;
	manual: ManualSubtitleOffset;
}): number {
	const serverSeconds = (input.serverDelayMs ?? 0) / 1000;
	const manualApplies = input.manual.mediaFileId === input.mediaFileId && input.manual.serverDelayMs === input.serverDelayMs;
	const displaySeconds = serverSeconds + (manualApplies ? input.manual.deltaSeconds : 0);

	return Math.min(MAX_DISPLAY_OFFSET_SECONDS, Math.max(MIN_DISPLAY_OFFSET_SECONDS, displaySeconds));
}

/** Records an absolute displayed shift (dialog slider, keyboard step) as a nudge against the current saved value. */
export function manualSubtitleOffsetForDisplay(input: {
	mediaFileId: string;
	serverDelayMs: number | undefined;
	displaySeconds: number;
}): ManualSubtitleOffset {
	const clampedSeconds = Math.min(MAX_DISPLAY_OFFSET_SECONDS, Math.max(MIN_DISPLAY_OFFSET_SECONDS, input.displaySeconds));

	return {
		mediaFileId: input.mediaFileId,
		serverDelayMs: input.serverDelayMs,
		deltaSeconds: clampedSeconds - (input.serverDelayMs ?? 0) / 1000,
	};
}
