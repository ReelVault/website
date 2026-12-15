import { createStoredPreference } from "@/utils/storage-preferences";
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

/** Scale is a whole percentage of the video-height-based base size. */
export function snapSubtitleScale(value: number): number {
	if (!Number.isFinite(value)) return DEFAULT_SUBTITLE_SCALE;

	const steps = Math.round(value / SUBTITLE_SCALE_STEP) * SUBTITLE_SCALE_STEP;

	return Math.min(SUBTITLE_SCALE_MAX, Math.max(SUBTITLE_SCALE_MIN, steps));
}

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

/**
 * Listener-backed player choices. A reset writes the default (rather than
 * dropping the key) and announces it, exactly as the hand-written stores did.
 */
export const seekStepPreference = createStoredPreference<SeekStep>({
	key: SEEK_STEP_STORAGE_KEY,
	parse: (raw) => (raw === "30" ? 30 : DEFAULT_SEEK_STEP),
	serialize: (step) => String(step),
	defaultValue: DEFAULT_SEEK_STEP,
	resetMode: "default",
});

export const getStoredSeekStep = (): SeekStep => seekStepPreference.get();
export const storeSeekStep = (step: SeekStep): void => seekStepPreference.set(step);
export const subscribeSeekStep = (listener: () => void): (() => void) => seekStepPreference.subscribe(listener);

export const aspectModePreference = createStoredPreference<AspectMode>({
	key: ASPECT_MODE_STORAGE_KEY,
	parse: (raw) => (raw !== null && (raw === "fit" || raw === "fill" || raw === "stretch" || raw === "zoom") ? raw : DEFAULT_ASPECT_MODE),
	serialize: (mode) => mode,
	defaultValue: DEFAULT_ASPECT_MODE,
	resetMode: "default",
});

export const getStoredAspectMode = (): AspectMode => aspectModePreference.get();
export const storeAspectMode = (mode: AspectMode): void => aspectModePreference.set(mode);
export const subscribeAspectMode = (listener: () => void): (() => void) => aspectModePreference.subscribe(listener);

export const subtitleFontPreference = createStoredPreference<SubtitleFont>({
	key: SUBTITLE_FONT_STORAGE_KEY,
	parse: (raw) => (raw === "sans" || raw === "heading" || raw === "mono" ? raw : DEFAULT_SUBTITLE_FONT),
	serialize: (font) => font,
	defaultValue: DEFAULT_SUBTITLE_FONT,
	resetMode: "default",
});

export const getStoredSubtitleFont = (): SubtitleFont => subtitleFontPreference.get();
export const storeSubtitleFont = (font: SubtitleFont): void => subtitleFontPreference.set(font);
export const subscribeSubtitleFont = (listener: () => void): (() => void) => subtitleFontPreference.subscribe(listener);

export const subtitleOutlinePreference = createStoredPreference<SubtitleOutline>({
	key: SUBTITLE_OUTLINE_STORAGE_KEY,
	parse: (raw) => (raw === "off" ? "off" : DEFAULT_SUBTITLE_OUTLINE),
	serialize: (outline) => outline,
	defaultValue: DEFAULT_SUBTITLE_OUTLINE,
	resetMode: "default",
});

export const getStoredSubtitleOutline = (): SubtitleOutline => subtitleOutlinePreference.get();
export const storeSubtitleOutline = (outline: SubtitleOutline): void => subtitleOutlinePreference.set(outline);
export const subscribeSubtitleOutline = (listener: () => void): (() => void) => subtitleOutlinePreference.subscribe(listener);

export const subtitleScalePreference = createStoredPreference<number>({
	key: SUBTITLE_SCALE_STORAGE_KEY,
	parse: (raw) => snapSubtitleScale(Number.parseFloat(raw ?? "")),
	serialize: (scale) => String(snapSubtitleScale(scale)),
	defaultValue: DEFAULT_SUBTITLE_SCALE,
	resetMode: "default",
});

export const getStoredSubtitleScale = (): number => subtitleScalePreference.get();
export const storeSubtitleScale = (scale: number): void => subtitleScalePreference.set(scale);
export const subscribeSubtitleScale = (listener: () => void): (() => void) => subtitleScalePreference.subscribe(listener);

/** The server has no preference field for this, so the key is scoped to the profile id. */
export const chapterThumbnailIntervalPreference = createStoredPreference<ChapterThumbnailInterval>({
	keyPrefix: `${CHAPTER_THUMBNAIL_INTERVAL_STORAGE_KEY}:`,
	defaultScope: "guest",
	parse: (raw) => CHAPTER_THUMBNAIL_INTERVAL_OPTIONS.find((option) => String(option) === raw) ?? DEFAULT_CHAPTER_THUMBNAIL_INTERVAL,
	serialize: (interval) => String(interval),
	defaultValue: DEFAULT_CHAPTER_THUMBNAIL_INTERVAL,
	resetMode: "default",
});

export const getStoredChapterThumbnailInterval = (profileId?: string): ChapterThumbnailInterval =>
	chapterThumbnailIntervalPreference.get(profileId);
export const storeChapterThumbnailInterval = (interval: ChapterThumbnailInterval, profileId?: string): void =>
	chapterThumbnailIntervalPreference.set(interval, profileId);
export const subscribeChapterThumbnailInterval = (listener: () => void): (() => void) =>
	chapterThumbnailIntervalPreference.subscribe(listener);

export const previewModePreference = createStoredPreference<PreviewMode>({
	key: PREVIEW_MODE_STORAGE_KEY,
	parse: (raw) => PREVIEW_MODES.find((mode) => mode === raw) ?? DEFAULT_PREVIEW_MODE,
	serialize: (mode) => mode,
	defaultValue: DEFAULT_PREVIEW_MODE,
	resetMode: "default",
});

export const getStoredPreviewMode = (): PreviewMode => previewModePreference.get();
export const storePreviewMode = (mode: PreviewMode): void => previewModePreference.set(mode);
export const subscribePreviewMode = (listener: () => void): (() => void) => previewModePreference.subscribe(listener);

export const tvSeekModePreference = createStoredPreference<TvSeekMode>({
	key: TV_SEEK_MODE_STORAGE_KEY,
	parse: (raw) => TV_SEEK_MODES.find((mode) => String(mode) === raw) ?? DEFAULT_TV_SEEK_MODE,
	serialize: (mode) => String(mode),
	defaultValue: DEFAULT_TV_SEEK_MODE,
	resetMode: "default",
});

export const getStoredTvSeekMode = (): TvSeekMode => tvSeekModePreference.get();
export const storeTvSeekMode = (mode: TvSeekMode): void => tvSeekModePreference.set(mode);
export const subscribeTvSeekMode = (listener: () => void): (() => void) => tvSeekModePreference.subscribe(listener);

export const timeLabelsPreference = createStoredPreference<TimeLabels>({
	key: TIME_LABELS_STORAGE_KEY,
	parse: parseTimeLabels,
	serialize: (labels) => JSON.stringify(labels),
	defaultValue: DEFAULT_TIME_LABELS,
	resetMode: "default",
});

export const getStoredTimeLabels = (): TimeLabels => timeLabelsPreference.get();
export const storeTimeLabels = (labels: TimeLabels): void => timeLabelsPreference.set(labels);
export const subscribeTimeLabels = (listener: () => void): (() => void) => timeLabelsPreference.subscribe(listener);

export const playerPreferenceStores = [
	seekStepPreference,
	aspectModePreference,
	subtitleFontPreference,
	subtitleOutlinePreference,
	subtitleScalePreference,
	chapterThumbnailIntervalPreference,
	previewModePreference,
	tvSeekModePreference,
	timeLabelsPreference,
];

/**
 * Resets the player choices that have no factory store: the equalizer config
 * and the volume, mute, playback-rate and bitrate-cap keys the controller and
 * the player page write directly. The audio delay is deliberately absent: it
 * is session-scoped state (sessionStorage, reset per media), not a device
 * preference.
 */
export const resetPlayerExtraPreferences = (): void => {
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
	for (const preference of playerPreferenceStores) preference.reset(profileId);

	resetPlayerExtraPreferences();
};
