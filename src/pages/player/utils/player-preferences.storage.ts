import { MAX_PLAYER_VOLUME } from "../utils/player-audio-boost";

const PLAYBACK_RATE_STORAGE_KEY = "reelvault:player:playbackRate";
const SEEK_STEP_STORAGE_KEY = "reelvault:player:seekStep";
const ASPECT_MODE_STORAGE_KEY = "reelvault:player:aspectMode";

export type SeekStep = 15 | 30;
export type AspectMode = "fit" | "fill" | "stretch" | "zoom";

export const DEFAULT_SEEK_STEP: SeekStep = 15;
export const DEFAULT_ASPECT_MODE: AspectMode = "fit";

const seekStepListeners = new Set<() => void>();
const aspectModeListeners = new Set<() => void>();

/** Error fields the player reacts to across client/server failure paths. */
export interface PlaybackErrorShape {
	status?: number;
	code?: string;
	message?: string;
}

/** Extracts known error fields without asserting an unknown rejection's shape. */
export function toPlaybackError(value: unknown): PlaybackErrorShape {
	const shape: PlaybackErrorShape = {};
	if (typeof value === "object" && value !== null) {
		if ("status" in value && typeof value.status === "number") shape.status = value.status;

		if ("code" in value && typeof value.code === "string") shape.code = value.code;

		if ("message" in value && typeof value.message === "string") shape.message = value.message;
	}

	return shape;
}

/** The server ends the session on admin stop or expiry — both surface as 403. */
export function isForbiddenPlaybackError(error: PlaybackErrorShape): boolean {
	return error.status === 403 || error.code === "forbidden";
}

export const getStoredVolume = (): number => {
	if (typeof window === "undefined") return 1;

	try {
		const stored = localStorage.getItem("reelvault:player:volume");
		if (stored !== null) {
			const parsed = Number.parseFloat(stored);
			if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= MAX_PLAYER_VOLUME) return parsed;
		}
	} catch {
		// ignore
	}

	return 1;
};

export const getStoredMuted = (): boolean => {
	if (typeof window === "undefined") return false;

	try {
		return localStorage.getItem("reelvault:player:muted") === "true";
	} catch {
		// ignore
	}

	return false;
};

export const getStoredPlaybackRate = (): number => {
	if (typeof window === "undefined") return 1;

	try {
		const parsed = Number.parseFloat(localStorage.getItem(PLAYBACK_RATE_STORAGE_KEY) ?? "");
		if (Number.isNaN(parsed)) return 1;

		return Math.min(3, Math.max(0.25, parsed));
	} catch {
		return 1;
	}
};

export const getStoredSeekStep = (): SeekStep => {
	if (typeof window === "undefined") return DEFAULT_SEEK_STEP;

	try {
		const stored = localStorage.getItem(SEEK_STEP_STORAGE_KEY);

		return stored === "30" ? 30 : DEFAULT_SEEK_STEP;
	} catch {
		return DEFAULT_SEEK_STEP;
	}
};

export const storeSeekStep = (step: SeekStep): void => {
	try {
		localStorage.setItem(SEEK_STEP_STORAGE_KEY, String(step));
	} catch {
		// Private mode can reject writes; the in-memory React state still updates.
	}
	for (const listener of seekStepListeners) listener();
};

export const subscribeSeekStep = (listener: () => void): (() => void) => {
	seekStepListeners.add(listener);

	return () => seekStepListeners.delete(listener);
};

function isAspectMode(value: string | null): value is AspectMode {
	return value === "fit" || value === "fill" || value === "stretch" || value === "zoom";
}

export const getStoredAspectMode = (): AspectMode => {
	if (typeof window === "undefined") return DEFAULT_ASPECT_MODE;

	try {
		const stored = localStorage.getItem(ASPECT_MODE_STORAGE_KEY);

		return isAspectMode(stored) ? stored : DEFAULT_ASPECT_MODE;
	} catch {
		return DEFAULT_ASPECT_MODE;
	}
};

export const storeAspectMode = (mode: AspectMode): void => {
	try {
		localStorage.setItem(ASPECT_MODE_STORAGE_KEY, mode);
	} catch {
		// Private mode can reject writes; the in-memory React state still updates.
	}
	for (const listener of aspectModeListeners) listener();
};

export const subscribeAspectMode = (listener: () => void): (() => void) => {
	aspectModeListeners.add(listener);

	return () => aspectModeListeners.delete(listener);
};
