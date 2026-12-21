import { useSyncExternalStore } from "react";

import { useStoredPreference } from "@/utils/storage-preferences";

import { getAudioDelay, getServerAudioDelay, subscribeAudioDelay } from "../utils/player-audio-delay";
import {
	type AspectMode,
	aspectModePreference,
	type ChapterThumbnailInterval,
	chapterThumbnailIntervalPreference,
	previewModePreference,
	type SeekStep,
	seekStepPreference,
	type SubtitleFont,
	subtitleFontPreference,
	type SubtitleOutline,
	subtitleOutlinePreference,
	subtitleScalePreference,
	timeLabelsPreference,
	type TvSeekMode,
	tvSeekModePreference,
} from "../utils/player-preferences.storage";
import type { PreviewMode } from "../utils/player-preview";
import type { TimeLabels } from "../utils/player-time-labels";

/** Local player preferences live outside React state: every consumer sees a change immediately. */
export function useSeekStep(): SeekStep {
	return useStoredPreference(seekStepPreference);
}

export function useAspectMode(): AspectMode {
	return useStoredPreference(aspectModePreference);
}

/** Session-only audio delay: no localStorage, no server value to hydrate. */
export function useAudioDelay(): number {
	return useSyncExternalStore(subscribeAudioDelay, getAudioDelay, getServerAudioDelay);
}

export function useSubtitleFont(): SubtitleFont {
	return useStoredPreference(subtitleFontPreference);
}

export function useSubtitleOutline(): SubtitleOutline {
	return useStoredPreference(subtitleOutlinePreference);
}

export function useSubtitleScale(): number {
	return useStoredPreference(subtitleScalePreference);
}

/** Chapter thumbnails are a browser-only preference scoped to the active profile. */
export function useChapterThumbnailInterval(profileId?: string): ChapterThumbnailInterval {
	return useStoredPreference(chapterThumbnailIntervalPreference, profileId);
}

export function usePreviewMode(): PreviewMode {
	return useStoredPreference(previewModePreference);
}

export function useTvSeekMode(): TvSeekMode {
	return useStoredPreference(tvSeekModePreference);
}

export function useTimeLabels(): TimeLabels {
	return useStoredPreference(timeLabelsPreference);
}
