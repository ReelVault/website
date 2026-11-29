export const AUDIO_DELAY_MIN = -5;
export const AUDIO_DELAY_MAX = 5;
export const AUDIO_DELAY_STEP = 0.1;
export const AUDIO_DELAY_DEFAULT = 0;

const AUDIO_DELAY_STORAGE_KEY = "reelvault:player:audioDelay";
const AUDIO_DELAY_MEDIA_KEY = "reelvault:player:audioDelayMedia";
const STEP_MULTIPLIER = 1 / AUDIO_DELAY_STEP;

const delayListeners = new Set<() => void>();
let inMemoryDelay = AUDIO_DELAY_DEFAULT;

/** Rounds to the 0.1 s grid and clamps to the supported range. */
export function snapAudioDelay(value: number): number {
	if (!Number.isFinite(value)) return AUDIO_DELAY_DEFAULT;

	const snapped = Math.round(value * STEP_MULTIPLIER) / STEP_MULTIPLIER;

	return Math.min(AUDIO_DELAY_MAX, Math.max(AUDIO_DELAY_MIN, snapped));
}

export function adjustAudioDelay(value: number, delta: number): number {
	return snapAudioDelay(value + delta);
}

export function formatAudioDelay(value: number): string {
	const rounded = snapAudioDelay(value);

	return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}s`;
}

/**
 * A media element cannot play audio earlier than its video, and a Web Audio
 * DelayNode only accepts non-negative delay. Negative values stay in the UI,
 * but the audible shift is clamped to zero instead of being silently inverted.
 */
export function applicableAudioDelay(value: number): number {
	return Math.max(0, snapAudioDelay(value));
}

function readSessionDelay(): number | undefined {
	try {
		const stored = sessionStorage.getItem(AUDIO_DELAY_STORAGE_KEY);
		if (stored === null) return undefined;

		const parsed = Number.parseFloat(stored);

		return Number.isFinite(parsed) ? snapAudioDelay(parsed) : undefined;
	} catch {
		return undefined;
	}
}

/** Audio delay is session-scoped: never seeded from localStorage or the server. */
export function getAudioDelay(): number {
	return readSessionDelay() ?? inMemoryDelay;
}

export function getServerAudioDelay(): number {
	return AUDIO_DELAY_DEFAULT;
}

export function setAudioDelay(value: number): void {
	const next = snapAudioDelay(value);
	inMemoryDelay = next;
	try {
		sessionStorage.setItem(AUDIO_DELAY_STORAGE_KEY, String(next));
	} catch {
		// Private mode can reject writes; the in-memory value still applies.
	}
	for (const listener of delayListeners) listener();
}

/** Resets only when a different source starts; a reload of the same media keeps the session value. */
export function resetAudioDelayForMedia(mediaId: string): void {
	let storedMediaId: string | null = null;
	try {
		storedMediaId = sessionStorage.getItem(AUDIO_DELAY_MEDIA_KEY);
		sessionStorage.setItem(AUDIO_DELAY_MEDIA_KEY, mediaId);
	} catch {
		// Private mode can reject writes; the in-memory value still resets below.
	}
	if (storedMediaId === mediaId) return;

	setAudioDelay(AUDIO_DELAY_DEFAULT);
}

export function subscribeAudioDelay(listener: () => void): () => void {
	delayListeners.add(listener);

	return () => delayListeners.delete(listener);
}
