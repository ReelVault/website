import { useSyncExternalStore } from "react";
import { getAudioDelay, getServerAudioDelay, subscribeAudioDelay } from "../utils/player-audio-delay";
import {
	type AspectMode,
	type ChapterThumbnailInterval,
	DEFAULT_ASPECT_MODE,
	DEFAULT_CHAPTER_THUMBNAIL_INTERVAL,
	DEFAULT_SEEK_STEP,
	DEFAULT_SUBTITLE_FONT,
	DEFAULT_SUBTITLE_OUTLINE,
	DEFAULT_SUBTITLE_SCALE,
	DEFAULT_TV_SEEK_MODE,
	getStoredAspectMode,
	getStoredChapterThumbnailInterval,
	getStoredPreviewMode,
	getStoredSeekStep,
	getStoredSubtitleFont,
	getStoredSubtitleOutline,
	getStoredSubtitleScale,
	getStoredTimeLabels,
	getStoredTvSeekMode,
	type SeekStep,
	type SubtitleFont,
	type SubtitleOutline,
	subscribeAspectMode,
	subscribeChapterThumbnailInterval,
	subscribePreviewMode,
	subscribeSeekStep,
	subscribeSubtitleFont,
	subscribeSubtitleOutline,
	subscribeSubtitleScale,
	subscribeTimeLabels,
	subscribeTvSeekMode,
	type TvSeekMode,
} from "../utils/player-preferences.storage";
import { DEFAULT_PREVIEW_MODE, type PreviewMode } from "../utils/player-preview";
import { DEFAULT_TIME_LABELS, type TimeLabels } from "../utils/player-time-labels";

/** Local player preferences live outside React state: every consumer sees a change immediately. */
export function useSeekStep(): SeekStep {
	return useSyncExternalStore(subscribeSeekStep, getStoredSeekStep, () => DEFAULT_SEEK_STEP);
}

export function useAspectMode(): AspectMode {
	return useSyncExternalStore(subscribeAspectMode, getStoredAspectMode, () => DEFAULT_ASPECT_MODE);
}

/** Session-only audio delay: no localStorage, no server value to hydrate. */
export function useAudioDelay(): number {
	return useSyncExternalStore(subscribeAudioDelay, getAudioDelay, getServerAudioDelay);
}

export function useSubtitleFont(): SubtitleFont {
	return useSyncExternalStore(subscribeSubtitleFont, getStoredSubtitleFont, () => DEFAULT_SUBTITLE_FONT);
}

export function useSubtitleOutline(): SubtitleOutline {
	return useSyncExternalStore(subscribeSubtitleOutline, getStoredSubtitleOutline, () => DEFAULT_SUBTITLE_OUTLINE);
}

export function useSubtitleScale(): number {
	return useSyncExternalStore(subscribeSubtitleScale, getStoredSubtitleScale, () => DEFAULT_SUBTITLE_SCALE);
}

/** Chapter thumbnails are a browser-only preference scoped to the active profile. */
export function useChapterThumbnailInterval(profileId?: string): ChapterThumbnailInterval {
	return useSyncExternalStore(
		subscribeChapterThumbnailInterval,
		() => getStoredChapterThumbnailInterval(profileId),
		() => DEFAULT_CHAPTER_THUMBNAIL_INTERVAL,
	);
}

export function usePreviewMode(): PreviewMode {
	return useSyncExternalStore(subscribePreviewMode, getStoredPreviewMode, () => DEFAULT_PREVIEW_MODE);
}

export function useTvSeekMode(): TvSeekMode {
	return useSyncExternalStore(subscribeTvSeekMode, getStoredTvSeekMode, () => DEFAULT_TV_SEEK_MODE);
}

export function useTimeLabels(): TimeLabels {
	return useSyncExternalStore(subscribeTimeLabels, getStoredTimeLabels, () => DEFAULT_TIME_LABELS);
}
