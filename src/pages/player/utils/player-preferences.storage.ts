import { DEFAULT_EQUALIZER_CONFIG, type EqualizerConfig, MAX_PLAYER_VOLUME, saveStoredEqualizerConfig } from "../utils/player-audio-boost";
import { DEFAULT_PREVIEW_MODE, PREVIEW_MODES, type PreviewMode } from "./player-preview";
import { DEFAULT_TIME_LABELS, type TimeLabels } from "./player-time-labels";

const PLAYBACK_RATE_STORAGE_KEY = "reelvault:player:playbackRate";
const SEEK_STEP_STORAGE_KEY = "reelvault:player:seekStep";
const ASPECT_MODE_STORAGE_KEY = "reelvault:player:aspectMode";
const SUBTITLE_FONT_STORAGE_KEY = "reelvault:player:subtitleFont";
const SUBTITLE_OUTLINE_STORAGE_KEY = "reelvault:player:subtitleOutline";
const SUBTITLE_SCALE_STORAGE_KEY = "reelvault:player:subtitleScale";
const CHAPTER_THUMBNAIL_INTERVAL_STORAGE_KEY = "reelvault:player:chapterThumbnailInterval";
const PREVIEW_MODE_STORAGE_KEY = "reelvault:player:previewMode";
const TV_SEEK_MODE_STORAGE_KEY = "reelvault:player:tvSeekMode";
const TIME_LABELS_STORAGE_KEY = "reelvault:player:timeLabels";

export type SeekStep = 15 | 30;
export type AspectMode = "fit" | "fill" | "stretch" | "zoom";
/** The UI fonts the subtitle overlay can use; all three are CSS-variable tokens. */
export type SubtitleFont = "sans" | "heading" | "mono";
export type SubtitleOutline = "on" | "off";
/** 0 disables chapter previews; the other values are sampling intervals in seconds. */
export type ChapterThumbnailInterval = 0 | 5 | 10 | 30;
export const CHAPTER_THUMBNAIL_INTERVAL_OPTIONS: readonly ChapterThumbnailInterval[] = [0, 5, 10, 30];
/** Relative seek applied to D-pad left/right on TV; desktop keyboard keeps `SeekStep`. */
export type TvSeekMode = 10 | 30 | 60 | "chapter";
export const TV_SEEK_MODES: readonly TvSeekMode[] = [10, 30, 60, "chapter"];

export const DEFAULT_SEEK_STEP: SeekStep = 15;
export const DEFAULT_ASPECT_MODE: AspectMode = "fit";
export const DEFAULT_SUBTITLE_FONT: SubtitleFont = "sans";
export const DEFAULT_SUBTITLE_OUTLINE: SubtitleOutline = "on";
export const SUBTITLE_SCALE_MIN = 80;
export const SUBTITLE_SCALE_MAX = 150;
export const SUBTITLE_SCALE_STEP = 10;
export const DEFAULT_SUBTITLE_SCALE = 100;
export const DEFAULT_CHAPTER_THUMBNAIL_INTERVAL: ChapterThumbnailInterval = 10;
export const DEFAULT_TV_SEEK_MODE: TvSeekMode = 30;

const seekStepListeners = new Set<() => void>();
const aspectModeListeners = new Set<() => void>();
const subtitleFontListeners = new Set<() => void>();
const subtitleOutlineListeners = new Set<() => void>();
const subtitleScaleListeners = new Set<() => void>();
const chapterThumbnailIntervalListeners = new Set<() => void>();
const previewModeListeners = new Set<() => void>();
const tvSeekModeListeners = new Set<() => void>();
const timeLabelsListeners = new Set<() => void>();

// useSyncExternalStore requires a stable object snapshot: parse only when the stored string changes.
let cachedTimeLabelsRaw: string | null = null;
let cachedTimeLabels: TimeLabels = DEFAULT_TIME_LABELS;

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

/** Scale is a whole percentage of the video-height-based base size. */
export function snapSubtitleScale(value: number): number {
	if (!Number.isFinite(value)) return DEFAULT_SUBTITLE_SCALE;

	const steps = Math.round(value / SUBTITLE_SCALE_STEP) * SUBTITLE_SCALE_STEP;

	return Math.min(SUBTITLE_SCALE_MAX, Math.max(SUBTITLE_SCALE_MIN, steps));
}

function isSubtitleFont(value: string | null): value is SubtitleFont {
	return value === "sans" || value === "heading" || value === "mono";
}

export const getStoredSubtitleFont = (): SubtitleFont => {
	if (typeof window === "undefined") return DEFAULT_SUBTITLE_FONT;

	try {
		const stored = localStorage.getItem(SUBTITLE_FONT_STORAGE_KEY);

		return isSubtitleFont(stored) ? stored : DEFAULT_SUBTITLE_FONT;
	} catch {
		return DEFAULT_SUBTITLE_FONT;
	}
};

export const storeSubtitleFont = (font: SubtitleFont): void => {
	try {
		localStorage.setItem(SUBTITLE_FONT_STORAGE_KEY, font);
	} catch {
		// Private mode can reject writes; the in-memory React state still updates.
	}
	for (const listener of subtitleFontListeners) listener();
};

export const subscribeSubtitleFont = (listener: () => void): (() => void) => {
	subtitleFontListeners.add(listener);

	return () => subtitleFontListeners.delete(listener);
};

export const getStoredSubtitleOutline = (): SubtitleOutline => {
	if (typeof window === "undefined") return DEFAULT_SUBTITLE_OUTLINE;

	try {
		return localStorage.getItem(SUBTITLE_OUTLINE_STORAGE_KEY) === "off" ? "off" : DEFAULT_SUBTITLE_OUTLINE;
	} catch {
		return DEFAULT_SUBTITLE_OUTLINE;
	}
};

export const storeSubtitleOutline = (outline: SubtitleOutline): void => {
	try {
		localStorage.setItem(SUBTITLE_OUTLINE_STORAGE_KEY, outline);
	} catch {
		// Private mode can reject writes; the in-memory React state still updates.
	}
	for (const listener of subtitleOutlineListeners) listener();
};

export const subscribeSubtitleOutline = (listener: () => void): (() => void) => {
	subtitleOutlineListeners.add(listener);

	return () => subtitleOutlineListeners.delete(listener);
};

export const getStoredSubtitleScale = (): number => {
	if (typeof window === "undefined") return DEFAULT_SUBTITLE_SCALE;

	try {
		return snapSubtitleScale(Number.parseFloat(localStorage.getItem(SUBTITLE_SCALE_STORAGE_KEY) ?? ""));
	} catch {
		return DEFAULT_SUBTITLE_SCALE;
	}
};

export const storeSubtitleScale = (scale: number): void => {
	const next = snapSubtitleScale(scale);
	try {
		localStorage.setItem(SUBTITLE_SCALE_STORAGE_KEY, String(next));
	} catch {
		// Private mode can reject writes; the in-memory React state still updates.
	}
	for (const listener of subtitleScaleListeners) listener();
};

export const subscribeSubtitleScale = (listener: () => void): (() => void) => {
	subtitleScaleListeners.add(listener);

	return () => subtitleScaleListeners.delete(listener);
};

/** The server has no preference field for this, so the key is scoped to the profile id. */
const chapterThumbnailIntervalKey = (profileId?: string) => `${CHAPTER_THUMBNAIL_INTERVAL_STORAGE_KEY}:${profileId ?? "guest"}`;

export const getStoredChapterThumbnailInterval = (profileId?: string): ChapterThumbnailInterval => {
	if (typeof window === "undefined") return DEFAULT_CHAPTER_THUMBNAIL_INTERVAL;

	try {
		const stored = localStorage.getItem(chapterThumbnailIntervalKey(profileId));

		return CHAPTER_THUMBNAIL_INTERVAL_OPTIONS.find((option) => String(option) === stored) ?? DEFAULT_CHAPTER_THUMBNAIL_INTERVAL;
	} catch {
		return DEFAULT_CHAPTER_THUMBNAIL_INTERVAL;
	}
};

export const storeChapterThumbnailInterval = (interval: ChapterThumbnailInterval, profileId?: string): void => {
	try {
		localStorage.setItem(chapterThumbnailIntervalKey(profileId), String(interval));
	} catch {
		// Private mode can reject writes; the next read falls back to the default.
	}
	for (const listener of chapterThumbnailIntervalListeners) listener();
};

export const subscribeChapterThumbnailInterval = (listener: () => void): (() => void) => {
	chapterThumbnailIntervalListeners.add(listener);

	return () => chapterThumbnailIntervalListeners.delete(listener);
};

export const getStoredPreviewMode = (): PreviewMode => {
	if (typeof window === "undefined") return DEFAULT_PREVIEW_MODE;

	try {
		const stored = localStorage.getItem(PREVIEW_MODE_STORAGE_KEY);

		return PREVIEW_MODES.find((mode) => mode === stored) ?? DEFAULT_PREVIEW_MODE;
	} catch {
		return DEFAULT_PREVIEW_MODE;
	}
};

export const storePreviewMode = (mode: PreviewMode): void => {
	try {
		localStorage.setItem(PREVIEW_MODE_STORAGE_KEY, mode);
	} catch {
		// Private mode can reject writes; the next read falls back to the default.
	}
	for (const listener of previewModeListeners) listener();
};

export const subscribePreviewMode = (listener: () => void): (() => void) => {
	previewModeListeners.add(listener);

	return () => previewModeListeners.delete(listener);
};

export const getStoredTvSeekMode = (): TvSeekMode => {
	if (typeof window === "undefined") return DEFAULT_TV_SEEK_MODE;

	try {
		const stored = localStorage.getItem(TV_SEEK_MODE_STORAGE_KEY);

		return TV_SEEK_MODES.find((mode) => String(mode) === stored) ?? DEFAULT_TV_SEEK_MODE;
	} catch {
		return DEFAULT_TV_SEEK_MODE;
	}
};

export const storeTvSeekMode = (mode: TvSeekMode): void => {
	try {
		localStorage.setItem(TV_SEEK_MODE_STORAGE_KEY, String(mode));
	} catch {
		// Private mode can reject writes; the next read falls back to the default.
	}
	for (const listener of tvSeekModeListeners) listener();
};

export const subscribeTvSeekMode = (listener: () => void): (() => void) => {
	tvSeekModeListeners.add(listener);

	return () => tvSeekModeListeners.delete(listener);
};

function parseTimeLabels(raw: string | null): TimeLabels {
	if (!raw) return DEFAULT_TIME_LABELS;

	try {
		const parsed: unknown = JSON.parse(raw);
		if (parsed && typeof parsed === "object") {
			const candidate: Record<string, unknown> = Object.fromEntries(Object.entries(parsed));

			return {
				elapsed: typeof candidate.elapsed === "boolean" ? candidate.elapsed : DEFAULT_TIME_LABELS.elapsed,
				remaining: typeof candidate.remaining === "boolean" ? candidate.remaining : DEFAULT_TIME_LABELS.remaining,
				total: typeof candidate.total === "boolean" ? candidate.total : DEFAULT_TIME_LABELS.total,
				end: typeof candidate.end === "boolean" ? candidate.end : DEFAULT_TIME_LABELS.end,
			};
		}
	} catch {
		// Corrupt storage falls back to the default labels.
	}

	return DEFAULT_TIME_LABELS;
}

export const getStoredTimeLabels = (): TimeLabels => {
	if (typeof window === "undefined") return DEFAULT_TIME_LABELS;

	const raw = localStorage.getItem(TIME_LABELS_STORAGE_KEY);
	if (raw !== cachedTimeLabelsRaw) {
		cachedTimeLabelsRaw = raw;
		cachedTimeLabels = parseTimeLabels(raw);
	}

	return cachedTimeLabels;
};

export const storeTimeLabels = (labels: TimeLabels): void => {
	cachedTimeLabelsRaw = JSON.stringify(labels);
	cachedTimeLabels = labels;
	try {
		localStorage.setItem(TIME_LABELS_STORAGE_KEY, cachedTimeLabelsRaw);
	} catch {
		// Private mode can reject writes; the in-memory snapshot still updates.
	}
	for (const listener of timeLabelsListeners) listener();
};

export const subscribeTimeLabels = (listener: () => void): (() => void) => {
	timeLabelsListeners.add(listener);

	return () => timeLabelsListeners.delete(listener);
};

/**
 * Returns every locally stored player choice to its default, notifying the
 * subscribers of the listener-backed stores so a mounted player follows at
 * once. Volume, mute, playback rate and the bitrate cap have no store
 * helpers here (the controller and the player page write them), so their
 * keys are dropped and the next read falls back to the default. The audio
 * delay is deliberately absent: it is session-scoped state (sessionStorage,
 * reset per media), not a device preference.
 */
export const resetPlayerPreferences = (profileId?: string): void => {
	storeSeekStep(DEFAULT_SEEK_STEP);
	storeAspectMode(DEFAULT_ASPECT_MODE);
	storeSubtitleFont(DEFAULT_SUBTITLE_FONT);
	storeSubtitleOutline(DEFAULT_SUBTITLE_OUTLINE);
	storeSubtitleScale(DEFAULT_SUBTITLE_SCALE);
	storeChapterThumbnailInterval(DEFAULT_CHAPTER_THUMBNAIL_INTERVAL, profileId);
	storePreviewMode(DEFAULT_PREVIEW_MODE);
	storeTvSeekMode(DEFAULT_TV_SEEK_MODE);
	storeTimeLabels(DEFAULT_TIME_LABELS);

	const defaultGains: EqualizerConfig["gains"] = [...DEFAULT_EQUALIZER_CONFIG.gains];
	saveStoredEqualizerConfig({ ...DEFAULT_EQUALIZER_CONFIG, gains: defaultGains });

	for (const key of ["reelvault:player:volume", "reelvault:player:muted", PLAYBACK_RATE_STORAGE_KEY, "reelvault:player:maxBitrate"]) {
		try {
			localStorage.removeItem(key);
		} catch {
			// Private mode can reject writes; the next read falls back to the default.
		}
	}
};
