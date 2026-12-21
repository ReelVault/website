import type { CollectionSortMode, MediaMarker, PlaybackCommand, ProfilePreferences, TranscodeProgressResponse } from "@reelvault/sdk";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import type { SessionQueueResponse } from "@reelvault/sdk/common";
import { COLLECTION_ITEMS_SORT } from "@reelvault/sdk/common/collection.constants";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import type Hls from "hls.js";
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { reelvault } from "@/client/client";
import { useCollectionDetails } from "@/client/hooks/use-collections";
import { useEpisodeNeighbors } from "@/client/hooks/use-episode-navigation";
import { savePlaybackProgress, usePlaybackSuggestion } from "@/client/hooks/use-me-playback";
import { useMetadataCollection } from "@/client/hooks/use-metadata-queries";
import {
	seekPlaybackSession,
	usePlaybackDiagnostics,
	useSubtitleContent,
	useSubtitleDownload,
	useSubtitleSearch,
	useTranscodeFinishedNotice,
	useTranscodeProgress,
} from "@/client/hooks/use-player-playback";
import {
	usePlayerChapters,
	usePlayerEpisode,
	usePlayerMarkers,
	usePlayerMetadata,
	usePlayerSubtitles,
} from "@/client/hooks/use-player-queries";
import { writeProfilePreferencesPatch } from "@/client/hooks/use-profile-preferences";
import { realtimeConnection, useRealtimeEvent } from "@/client/hooks/use-realtime";
import { useSeasons } from "@/client/hooks/use-seasons";
import { useSubtitleDelay } from "@/client/hooks/use-subtitle-delay";
import { episodeKeys, mePlaybackKeys, playbackSessionKeys, seasonKeys, watchedHistoryKeys } from "@/client/utils/query-keys";
import { useInterval } from "@/hooks/use-interval";
import { detach, noopCleanup } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { resumePlaySearch } from "@/utils/episode-play-navigation";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { announcePlayerChange } from "../components/player-announcer.store";
import type { PlayerVolumeValue } from "../player-context";
import {
	applyVolumeToElement,
	disposeAudioBoost,
	MAX_PLAYER_VOLUME,
	setElementMuted,
	setElementPlaybackRate,
	syncMediaElementSettings,
} from "../utils/player-audio-boost";
import { releaseYearOf, resolveNextEpisode, toCurrentEpisodeInfo, toNextEpisodeSuggestion } from "../utils/player-next-episode";
import {
	getStoredMuted,
	getStoredPlaybackRate,
	getStoredVolume,
	isForbiddenPlaybackError,
	toPlaybackError,
} from "../utils/player-preferences.storage";
import { findRecapMarker, shouldAutoSkipMarker } from "../utils/player-recap";
import { consumeSleepAfterEpisode } from "../utils/player-sleep-timer";
import {
	type ManualSubtitleOffset,
	manualSubtitleOffsetForDisplay,
	resolveDisplaySubtitleOffsetSeconds,
} from "../utils/player-subtitle-delay";
import { INITIAL_SUBTITLE_MUTE_STATE, type SubtitleMuteState, subtitleSelectionOnMute } from "../utils/player-subtitle-mute";
import type { PlayerTimeStore } from "../utils/player-time-store";
import { type BufferedRange, formatTime, hasBufferAt, isSafeSeek, sessionTerminatedMessage } from "../utils/player-utils";
import {
	isBitmapSubtitle,
	type PlaybackSettings,
	type PlayerMediaFile,
	type SubtitleOption,
	type SubtitlePreferences,
} from "../utils/player.types";

// Stable identities for empty background resource reads — applyTime/markersValue
// must not get fresh identities on every controller render.
const EMPTY_MEDIA_MARKERS: MediaMarker[] = [];
const EMPTY_SUBTITLES: SubtitleOption[] = [];
const EMPTY_CHAPTERS: MediaFileChapter[] = [];

/** Volume/mute/playback-rate slice owned by the provider (PlayerVolumeContext). */
export interface PlayerVolumeState {
	volume: number;
	isMuted: boolean;
	playbackRate: number;
	setVolume: (value: number) => void;
	setMuted: (muted: boolean) => void;
	setPlaybackRate: (rate: number) => void;
}

const HEARTBEAT_INTERVAL_MS = 10_000;
const MIN_HEARTBEAT_INTERVAL_MS = 5_000;
const RECOVERY_WINDOW_MS = 60_000;
const MAX_AUTOMATIC_RECOVERIES = 3;
const RECOVERY_RESET_PLAYBACK_SECONDS = 3;
const DIAGNOSTICS_POLL_INTERVAL_MS = 2500;
// One departure (tab close, navigate away, unmount) can fire visibilitychange,
// pagehide, beforeunload AND the effect cleanup — collapse those saves into one.
const PROGRESS_FLUSH_DEDUPE_MS = 2_000;
const PLAYER_PATH_PREFIX_REGEX = /^\/player\//;

// Stable identity for "no transcode data" — a fresh [] per render would churn
// every closure that captures transcodedRanges (seek → actions slice).
const EMPTY_BUFFERED_RANGES: BufferedRange[] = [];

// Pure decision helpers. They keep the branchy *reading* of state out of the
// controller and seek bodies — no store writes, timers or async sequencing move.
function isStaleSeekRequest(aborted: boolean, requestId: number, currentRequestId: number): boolean {
	return aborted || requestId !== currentRequestId;
}

function isNoOpSeek(targetPosition: number, currentTime: number, canPlay: boolean): boolean {
	return targetPosition === currentTime && canPlay;
}

function canSeekWithinBuffer(
	video: HTMLVideoElement,
	targetPosition: number,
	streamStartTime: number,
	transcodedRanges: BufferedRange[],
): boolean {
	return isSafeSeek(targetPosition, streamStartTime, video, transcodedRanges);
}

function needsTimeAdjustment(currentVideoTime: number, targetOffset: number): boolean {
	return Math.abs(currentVideoTime - targetOffset) > 0.5;
}

function isInitialResumePending(initialPosition: number, hasAppliedInitialResume: boolean): boolean {
	return initialPosition > 0 && !hasAppliedInitialResume;
}

function canAutoPlayAfterReload(userPlayIntent: boolean, isMounted: boolean, isTerminated: boolean): boolean {
	return userPlayIntent && isMounted && !isTerminated;
}

function resolvePreferredSubtitleLanguages(language: string, fallback: string | null | undefined): string[] {
	return [language, ...(fallback ?? "").split(",")]
		.map((item) => item.trim().toLowerCase())
		.filter((item, index, all) => item !== "" && all.indexOf(item) === index);
}

function resolveInitialSubtitleId(subtitlesEnabled: boolean, subtitleId: string | null | undefined): string | undefined {
	return subtitlesEnabled && subtitleId ? subtitleId : undefined;
}

function resolveDocumentVisibility(): boolean {
	return typeof document === "undefined" || document.visibilityState === "visible";
}

function resolveTranscodedRanges(data: TranscodeProgressResponse | undefined): BufferedRange[] {
	return data?.ranges.map((range) => ({ startTime: range.startTime, endTime: range.endTime })) ?? EMPTY_BUFFERED_RANGES;
}

function currentMovieIndexIn(isCollectionMode: boolean, items: Array<{ id: string }>, metadataId: string): number {
	return isCollectionMode && items.length > 0 ? items.findIndex((item) => item.id === metadataId) : -1;
}

function nextMovieItemIn<T>(isCollectionMode: boolean, items: T[], currentIndex: number): T | null {
	return isCollectionMode && currentIndex !== -1 && currentIndex < items.length - 1 ? (items[currentIndex + 1] ?? null) : null;
}

function resolveSubtitleLanguage(preferences: { subtitleLanguage?: string | null } | undefined): string {
	return preferences?.subtitleLanguage ?? "en";
}

function resolveSortMode(data: { sortMode?: CollectionSortMode | null } | undefined): CollectionSortMode {
	// Fallback only for missing data; a loaded collection's mode is typed.
	return data?.sortMode ?? "release_date";
}

function resolveCollectionItems<T>(data: { data?: T[] | null } | undefined): T[] {
	return data?.data ?? [];
}

function resolveActiveMarker(markers: MediaMarker[], markerId: string | null): MediaMarker | null {
	return markers.find((marker) => marker.id === markerId) ?? null;
}

function resolveSubtitleStyle(preferences: Partial<SubtitlePreferences> | undefined) {
	return {
		subtitleSize: preferences?.subtitleSize ?? "normal",
		subtitlePosition: preferences?.subtitlePosition ?? "bottom",
		subtitleColor: preferences?.subtitleColor ?? "white",
		subtitleBackground: preferences?.subtitleBackground ?? "semi",
	};
}

function resolveNextEpisodeTarget(mediaFileId: string | undefined) {
	const [cleanId = "", query = ""] = (mediaFileId ?? "").replace(PLAYER_PATH_PREFIX_REGEX, "").split("?");
	const searchParams = new URLSearchParams(query);
	const collectionId = searchParams.get("collectionId");
	const search = searchParams.get("collection") === "true" ? { collection: true, ...(collectionId ? { collectionId } : {}) } : {};

	return { cleanId, search };
}

function isHeldForInitialResume(initialPosition: number, hasAppliedInitialResume: boolean): boolean {
	return initialPosition > 0 && !hasAppliedInitialResume;
}

function bufferedRangesFrom(video: HTMLVideoElement, streamStart: number): BufferedRange[] {
	const buf = video.buffered;
	const ranges: BufferedRange[] = [];
	for (let i = 0; i < buf.length; i++) {
		ranges.push({ startTime: streamStart + buf.start(i), endTime: streamStart + buf.end(i) });
	}

	return ranges;
}

function shouldReplaceBuffered(prev: BufferedRange[], next: BufferedRange[]): boolean {
	if (prev.length !== next.length) return true;

	for (let i = 0; i < prev.length; i++) {
		const prevRange = prev[i];
		const nextRange = next[i];
		if (!(prevRange && nextRange)) return true;
		if (prevRange.startTime !== nextRange.startTime || prevRange.endTime !== nextRange.endTime) return true;
	}

	return false;
}

function subtitleAnnouncementLabel(subId: string | undefined, subtitles: SubtitleOption[]): string {
	if (subId === undefined) return m.player_subtitles_disabled();

	const subtitle = subtitles.find((candidate) => candidate.id === subId);

	return m.player_a11y_subtitle_changed({ label: subtitle?.label ?? subtitle?.language ?? subId });
}

function shouldSkipProgressSync(position: number, force: boolean, lastSynced: number | null, lastForcedAt: number): boolean {
	if (typeof position !== "number" || !Number.isFinite(position) || position <= 0) return true;
	if (!force && lastSynced !== null && Math.abs(position - lastSynced) < 1) return true;

	return force && Date.now() - lastForcedAt < 1500;
}

function shouldSkipRestore(
	pendingPosition: number | null,
	currentPosition: number,
	restoredConfigKey: string | null,
	configKey: string,
	video: HTMLVideoElement | null,
): video is null {
	return currentPosition <= 0 || (!pendingPosition && restoredConfigKey === configKey) || !video;
}

function shouldGoBack(): boolean {
	return typeof window !== "undefined" && window.history.length > 1;
}

export function usePlayerVolumeState(videoRef: RefObject<HTMLVideoElement | null>): PlayerVolumeState {
	const [volume, setVolumeState] = useState<number>(getStoredVolume);
	const [isMuted, setIsMutedState] = useState<boolean>(getStoredMuted);
	const [playbackRate, setPlaybackRateState] = useState(getStoredPlaybackRate);
	const volumeRef = useRef(volume);
	useEffect(() => {
		volumeRef.current = volume;
	}, [volume]);

	const setVolume = (value: number) => {
		const clamped = Math.max(0, Math.min(MAX_PLAYER_VOLUME, value));
		const video = videoRef.current;
		if (video) applyVolumeToElement(video, clamped);

		setVolumeState(clamped);
		try {
			localStorage.setItem("reelvault:player:volume", String(clamped));
		} catch {
			// ignore
		}
	};

	const setMuted = (muted: boolean) => {
		if (videoRef.current) setElementMuted(videoRef.current, muted);

		setIsMutedState(muted);
		try {
			localStorage.setItem("reelvault:player:muted", String(muted));
		} catch {
			// ignore
		}

		if (!muted && volumeRef.current === 0) {
			setVolume(0.5);
		}
	};

	const setPlaybackRate = (rate: number) => {
		if (videoRef.current) setElementPlaybackRate(videoRef.current, rate);

		setPlaybackRateState(rate);
		try {
			localStorage.setItem("reelvault:player:playbackRate", String(rate));
		} catch {
			// ignore
		}
	};

	// Sync stored volume/muted/rate (localStorage) onto the native element on mount —
	// state alone never reaches <video> until the user touches the controls.
	useEffect(() => {
		const video = videoRef.current;
		if (!video) return;

		syncMediaElementSettings(video, { volume, isMuted, playbackRate });
	}, [videoRef, volume, isMuted, playbackRate]);

	return { volume, isMuted, playbackRate, setVolume, setMuted, setPlaybackRate };
}

/** The start position: the server-decided resume point rewound by the viewer's preference, else the beginning. */
function resolveInitialPosition(resumePositionSeconds: number | undefined, resumeRewindSeconds: number | undefined): number {
	return resumePositionSeconds ? Math.max(0, resumePositionSeconds - (resumeRewindSeconds ?? 0)) : 0;
}

export function usePlayerController({
	mediaFileId,
	mediaFile,
	session,
	sessionId,
	resumePositionSeconds,
	playbackConfigKey,
	onSessionExpired,
	settings,
	profileId,
	profilePreferences,
	timeStore,
	videoRef,
	volumeState,
}: {
	mediaFileId: string;
	mediaFile: PlayerMediaFile;
	session: SessionQueueResponse;
	sessionId: string;
	/** Server-decided resume point (explicit episode choice, else the per-file playback status); absent starts at the beginning. */
	resumePositionSeconds: number | undefined;
	playbackConfigKey: string;
	onSessionExpired: () => Promise<void>;
	settings: PlaybackSettings;
	profileId: string | undefined;
	timeStore: PlayerTimeStore;
	/** Owned by the provider — shared <video> element ref. */
	videoRef: RefObject<HTMLVideoElement | null>;
	/** Owned by the provider (PlayerVolumeContext state) — see usePlayerVolumeState. */
	volumeState: PlayerVolumeState;
	profilePreferences:
		| Partial<
				Pick<
					ProfilePreferences,
					| "autoplay"
					| "resumeRewindSeconds"
					| "autoSkipIntro"
					| "autoSkipCredits"
					| "autoSkipRecap"
					| "subtitleSize"
					| "subtitlePosition"
					| "subtitleColor"
					| "subtitleBackground"
					| "subtitleLanguage"
					| "subtitleFallbackLanguages"
				>
		  >
		| undefined;
}) {
	// -------------------------------------------------------------------------
	// Core refs
	// -------------------------------------------------------------------------

	/** Ref to the native <video> element. */
	/** Ref to the active Hls instance — set by AppPlayerSurface after mount. */
	const hlsRef = useRef<Hls | null>(null);
	const queryClient = useQueryClient();
	const volumeStateRef = useRef<PlayerVolumeValue>({
		volume: volumeState.volume,
		isMuted: volumeState.isMuted,
		playbackRate: volumeState.playbackRate,
	});
	useEffect(() => {
		volumeStateRef.current = { volume: volumeState.volume, isMuted: volumeState.isMuted, playbackRate: volumeState.playbackRate };
	}, [volumeState.volume, volumeState.isMuted, volumeState.playbackRate]);

	const restoredPlaybackConfigRef = useRef<string | null>(null);
	const pendingSeekPositionRef = useRef<number | null>(null);
	const streamStartTimeRef = useRef(0);
	const hasStartedInitialResumeRef = useRef(false);
	/** True once the restored (saved) position has actually landed on the <video>. */
	const hasAppliedInitialResumeRef = useRef(false);
	const lastPositionBeforeConfigChangeRef = useRef(0);
	const isRecoveringSessionRef = useRef(false);
	const recoveryTimestampsRef = useRef<number[]>([]);
	const isTerminatedRef = useRef(false);
	const isMountedRef = useRef(true);
	// Last explicit user play/pause decision (default: autoplay on open). Every
	// delayed/auto path that would start playback must respect it, so a user
	// pause survives playlist reloads, quality changes and session reconnects.
	const userPlayIntentRef = useRef(true);

	useEffect(() => {
		isMountedRef.current = true;
		const video = videoRef.current;

		return () => {
			isMountedRef.current = false;
			if (video) {
				disposeAudioBoost(video);
			}
		};
	}, [videoRef]);

	const onSessionExpiredRef = useRef(onSessionExpired);
	useEffect(() => {
		onSessionExpiredRef.current = onSessionExpired;
	}, [onSessionExpired]);

	// -------------------------------------------------------------------------
	// Playback state
	// -------------------------------------------------------------------------

	const [playlistRevision, setPlaylistRevision] = useState(0);
	// Playhead lives in timeStore (external store) — see usePlayerTime. Only
	// marker enter/exit transitions stay in React state.
	const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
	const activeMarkerIdRef = useRef<string | null>(null);
	const [bufferedRanges, setBufferedRanges] = useState<BufferedRange[]>([]);
	const [canPlay, setCanPlay] = useState(false);
	const [isBuffering, setIsBuffering] = useState(true);
	const [playerError, setPlayerErrorState] = useState(false);
	const [isPaused, setIsPaused] = useState(true);
	// Values live in PlayerVolumeContext (provider-owned); the controller drives the element through the setters only.
	const { setVolume, setMuted: setVolumeMuted, setPlaybackRate } = volumeState;
	const [isNextEpisodeDismissed, setIsNextEpisodeDismissed] = useState(false);
	const isNextEpisodeDismissedRef = useRef(false);
	useEffect(() => {
		isNextEpisodeDismissedRef.current = isNextEpisodeDismissed;
	}, [isNextEpisodeDismissed]);
	const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
	// Mute/subtitle coordination uses refs so it never changes the effect graph
	// that protects seek, resume and HLS recovery.
	const isMutedRef = useRef(volumeState.isMuted);
	const subtitleMuteStateRef = useRef<SubtitleMuteState>(INITIAL_SUBTITLE_MUTE_STATE);
	useEffect(() => {
		isMutedRef.current = volumeState.isMuted;
	}, [volumeState.isMuted]);
	const initialSubtitleId = resolveInitialSubtitleId(session.subtitlesEnabled, session.subtitleId);
	const [selectedSubtitleId, setSelectedSubtitleIdState] = useState<string | undefined>(initialSubtitleId);
	const selectedSubtitleIdRef = useRef(selectedSubtitleId);
	useEffect(() => {
		selectedSubtitleIdRef.current = selectedSubtitleId;
	}, [selectedSubtitleId]);
	// Default search language comes from the profile preferences (server data),
	// not a hardcoded locale.
	const [subtitleLanguage, setSubtitleLanguage] = useState(() => resolveSubtitleLanguage(profilePreferences));
	// Preferred subtitle languages in priority order: the search language first, then the profile's fallbacks.
	const fallbackSubtitleLanguages = profilePreferences?.subtitleFallbackLanguages;
	const preferredSubtitleLanguages = useMemo(
		() => resolvePreferredSubtitleLanguages(subtitleLanguage, fallbackSubtitleLanguages),
		[subtitleLanguage, fallbackSubtitleLanguages],
	);
	// Session-only nudge on top of the saved shift. Keyed to (mediaFileId,
	// savedMs) inside resolveDisplaySubtitleOffsetSeconds, so a changed saved
	// value drops it by derivation — no render-phase or effect reset needed.
	const [manualSubtitleOffset, setManualSubtitleOffset] = useState<ManualSubtitleOffset>({
		mediaFileId,
		serverDelayMs: undefined,
		deltaSeconds: 0,
	});
	const [isDocumentVisible, setIsDocumentVisible] = useState(resolveDocumentVisibility);

	useEffect(() => {
		const handleVisibility = () => setIsDocumentVisible(document.visibilityState === "visible");
		document.addEventListener("visibilitychange", handleVisibility);

		return () => document.removeEventListener("visibilitychange", handleVisibility);
	}, []);

	// -------------------------------------------------------------------------
	// Buffered ranges — read directly from the <video> element's TimeRanges.
	// -------------------------------------------------------------------------

	const refreshBufferedRanges = () => {
		const video = videoRef.current;
		if (!video) return;

		const ranges = bufferedRangesFrom(video, streamStartTimeRef.current);

		// "timeupdate"/"progress" fire constantly while the buffer is unchanged —
		// bail out with the previous array so React can skip the re-render.
		setBufferedRanges((prev) => (shouldReplaceBuffered(prev, ranges) ? ranges : prev));
	};

	// -------------------------------------------------------------------------
	// Queries & mutations
	// -------------------------------------------------------------------------

	// Background resource reads: the controller mounts only after the player
	// shell/session exists, so none of these block the first frame.
	const metadataQuery = usePlayerMetadata(mediaFile.metadataId);
	// Same hook + query key the settings delay control writes through: one
	// cached read serves controller rendering and the control (no metadata id
	// here — the series read stays with the control that edits that scope).
	const delayQuery = useSubtitleDelay(mediaFileId);
	const subtitlesQuery = usePlayerSubtitles(mediaFileId);
	const markersQuery = usePlayerMarkers(mediaFileId);
	const chaptersQuery = usePlayerChapters(mediaFileId);
	const episodeQuery = usePlayerEpisode(mediaFile.episodeId);
	const neighborsQuery = useEpisodeNeighbors(mediaFile.metadataId, mediaFile.episodeId, { enabled: Boolean(mediaFile.episodeId) });
	// The file preferences read carries the profile's effective saved shift
	// (file override, else the series fallback — resolved by the server). The
	// displayed offset derives from it in this same render, so the saved shift
	// is already applied when the first subtitle cue renders.
	const savedSubtitleDelayMs = delayQuery.fileDelayMs;
	const subtitleOffset = resolveDisplaySubtitleOffsetSeconds({
		mediaFileId,
		serverDelayMs: savedSubtitleDelayMs,
		manual: manualSubtitleOffset,
	});
	const setSubtitleOffset = (displaySeconds: number) => {
		setManualSubtitleOffset(manualSubtitleOffsetForDisplay({ mediaFileId, serverDelayMs: savedSubtitleDelayMs, displaySeconds }));
	};
	const adjustSubtitleOffset = (delta: number) => {
		setManualSubtitleOffset((previous) => {
			const current = resolveDisplaySubtitleOffsetSeconds({ mediaFileId, serverDelayMs: savedSubtitleDelayMs, manual: previous });

			return manualSubtitleOffsetForDisplay({
				mediaFileId,
				serverDelayMs: savedSubtitleDelayMs,
				displaySeconds: Math.round((current + delta) * 10) / 10,
			});
		});
	};
	// TV-series-only data: the hook keys off episodeId, so movies skip it.
	const seasonsQuery = useSeasons(mediaFile.episodeId ? mediaFile.metadataId : "");
	const diagnosticsQuery = usePlaybackDiagnostics(sessionId, isDiagnosticsOpen, DIAGNOSTICS_POLL_INTERVAL_MS);
	// Server ranges show how far the transcode has gotten (the bar's buffered
	// overlay can span hours); hls.js only appends ~30-60 s to video.buffered.
	const transcodeProgressQuery = useTranscodeProgress(sessionId, isDocumentVisible);
	useTranscodeFinishedNotice(transcodeProgressQuery.data);
	// The query result object is not stable across controller renders; callbacks
	// read refetch through a ref so `actions` keeps one identity.
	const { refetch: refetchTranscodeProgress } = transcodeProgressQuery;
	const refetchTranscodeProgressRef = useRef(refetchTranscodeProgress);
	useEffect(() => {
		refetchTranscodeProgressRef.current = refetchTranscodeProgress;
	});
	const transcodedRanges: BufferedRange[] = resolveTranscodedRanges(transcodeProgressQuery.data);

	// seek reads the ranges through a ref so its closure (and the actions slice
	// that exposes it) keeps a stable identity between transcode polls.
	const transcodedRangesRef = useRef<BufferedRange[]>(EMPTY_BUFFERED_RANGES);
	useEffect(() => {
		transcodedRangesRef.current = transcodedRanges;
	}, [transcodedRanges]);

	// After a server-side seek the encode restarts from the new position and the
	// old ranges are wiped on disk — drop the cached ones too, so the bar stops
	// drawing a stale pre-seek span and isSafeSeek stops trusting it. The next
	// poll (or the explicit refetch below) repopulates from the fresh playlist.
	const clearTranscodedRanges = useCallback(() => {
		queryClient.setQueryData(playbackSessionKeys.transcodeProgress(sessionId), (prev: TranscodeProgressResponse | undefined) =>
			// "pending" keeps the poll alive: a stale "completed" would stop it for good after the restart.
			prev ? { ...prev, state: "pending", ranges: [], transcodedSeconds: 0, transcodedUntil: 0, progressPercent: 0 } : prev,
		);
		transcodedRangesRef.current = EMPTY_BUFFERED_RANGES;
	}, [queryClient, sessionId]);

	// The stable empty array keeps effect dependencies from re-firing before the
	// background subtitle list arrives.
	const subtitles: SubtitleOption[] = subtitlesQuery.data ?? EMPTY_SUBTITLES;
	const selectedSubtitle = subtitles.find((subtitle) => subtitle.id === selectedSubtitleId);

	// One selection path for the dialog, the keyboard shortcuts and subtitle downloads:
	// every switch is announced, without tying the live region to the playhead.
	const applySubtitleSelection = (subId: string | undefined) => {
		setSelectedSubtitleIdState(subId);
		announcePlayerChange(subtitleAnnouncementLabel(subId, subtitles));
	};

	// An explicit choice made while muted must survive the later unmute.
	const setSelectedSubtitleId = (subId: string | undefined) => {
		if (isMutedRef.current) subtitleMuteStateRef.current = { ...subtitleMuteStateRef.current, explicitChoice: true };
		applySubtitleSelection(subId);
	};

	// Every mute entry point (buttons, shortcuts, touch gestures, volumechange,
	// remote commands) goes through the actions slice, so this is the one place
	// that couples subtitles to mute. The element/HLS path stays unchanged.
	const setMuted = (muted: boolean) => {
		const wasMuted = isMutedRef.current;
		if (muted !== wasMuted) {
			const trackIds = subtitles.filter((subtitle) => !isBitmapSubtitle(subtitle.format)).map((subtitle) => subtitle.id);
			const next = subtitleSelectionOnMute({
				wasMuted,
				muted,
				currentId: selectedSubtitleIdRef.current,
				trackIds,
				state: subtitleMuteStateRef.current,
			});
			subtitleMuteStateRef.current = next.state;
			isMutedRef.current = muted;
			if (next.id !== selectedSubtitleIdRef.current) applySubtitleSelection(next.id);
		}

		setVolumeMuted(muted);
	};

	const subtitleContentQuery = useSubtitleContent(selectedSubtitle?.id);
	const subtitleSearchMutation = useSubtitleSearch(mediaFileId, subtitleLanguage);

	const subtitleCandidates = subtitleSearchMutation.data?.flatMap((response) =>
		response.results.map((result) => ({ providerId: response.providerId, ...result })),
	);

	const [downloadingCandidateId, setDownloadingCandidateId] = useState<string | null>(null);

	const subtitleDownloadMutation = useSubtitleDownload(mediaFileId, (subId) => {
		setSelectedSubtitleId(subId);
		setDownloadingCandidateId(null);
		toast.success(m.player_subtitles_downloaded_enabled());
	});
	const { mutate: mutateSubtitleDownload, isPending: isDownloadingSubtitle, isError: isDownloadError } = subtitleDownloadMutation;

	const downloadSubtitle = (providerId: string, subtitleId: string) => {
		const key = `${providerId}:${subtitleId}`;
		setDownloadingCandidateId(key);
		toast.loading(m.player_downloading_subtitles(), { id: "download-subtitle" });
		mutateSubtitleDownload(
			{ providerId, subtitleId },
			{
				onSuccess: () => {
					toast.dismiss("download-subtitle");
				},
				onError: () => {
					setDownloadingCandidateId(null);
					// The download hook reports the failure; only the loading toast is dismissed here.
					toast.dismiss("download-subtitle");
				},
			},
		);
	};

	// -------------------------------------------------------------------------
	// Markers & playhead writes — applyTime must exist before the seek/restore
	// paths below because every time transition routes through it. Markers are a
	// background read, so applyTime reads them through a ref to keep its identity
	// stable and avoid re-firing the guarded seek/resume effects when they arrive.
	// -------------------------------------------------------------------------

	const markers = markersQuery.data ?? EMPTY_MEDIA_MARKERS;
	const markersRef = useRef<MediaMarker[]>(EMPTY_MEDIA_MARKERS);
	useEffect(() => {
		markersRef.current = markers;
	}, [markers]);

	const applyTime = useCallback(
		(absoluteTime: number) => {
			timeStore.set(absoluteTime);
			const nextMarkerId =
				markersRef.current.find((marker) => absoluteTime >= marker.startSeconds && absoluteTime < marker.endSeconds)?.id ?? null;
			if (nextMarkerId !== activeMarkerIdRef.current) {
				activeMarkerIdRef.current = nextMarkerId;
				setActiveMarkerId(nextMarkerId);
			}
		},
		[timeStore],
	);

	// -------------------------------------------------------------------------
	// Initial resume position
	// -------------------------------------------------------------------------

	// The start-blocking progress read already resolved before the shell mounted
	// and the page hands over the server-decided resume point (its completion,
	// near-end and compatible-version rules already applied there). The only
	// local adjustment left is the viewer's own resume-rewind preference.
	const initialPosition = resolveInitialPosition(resumePositionSeconds, profilePreferences?.resumeRewindSeconds);

	const initialPositionRef = useRef(initialPosition);
	useEffect(() => {
		initialPositionRef.current = initialPosition;
	}, [initialPosition]);

	// Hold playback at the first canplay while a saved position still needs to be
	// restored, so the video doesn't visibly start from 0 and jump forward later.
	const isPlaybackHeld = () => isHeldForInitialResume(initialPositionRef.current, hasAppliedInitialResumeRef.current);

	const settingsRef = useRef(settings);
	useEffect(() => {
		settingsRef.current = settings;
	}, [settings]);

	// Languages of the tracks the user is actually watching — persisted with the
	// progress so the whole title/series remembers them (pkt: per-series prefs).
	const audioLanguageRef = useRef<string | null>(null);
	useEffect(() => {
		const index = settings.audioStreamIndex ?? session.audioStreamIndex;
		audioLanguageRef.current = mediaFile.audioStreams.find((stream) => stream.index === index)?.language ?? null;
	}, [mediaFile.audioStreams, settings.audioStreamIndex, session.audioStreamIndex]);

	const subtitleLanguageRef = useRef<string | null>(null);
	useEffect(() => {
		subtitleLanguageRef.current = subtitles.find((subtitle) => subtitle.id === selectedSubtitleId)?.language ?? null;
	}, [subtitles, selectedSubtitleId]);

	// The server resolves the smart selection (profile preferences, per-title
	// languages, saved per-title choice) into session.subtitleId — the client
	// mirrors that decision instead of re-running its own language match. The
	// initializer captures it; no later effect re-applies it, so a session
	// created by an audio/quality switch keeps the user's current selection.	// -------------------------------------------------------------------------
	// Reset on quality/audio change
	// -------------------------------------------------------------------------

	const lastResetConfigKeyRef = useRef<string | null>(null);

	// react-doctor-disable-next-line react-doctor/no-adjust-state-on-prop-change -- reset player buffering state on transcode quality/audio switch
	useEffect(() => {
		// The reset is keyed to playbackConfigKey: stable dependencies (applyTime,
		// videoRef) may change identity mid-session without a config change, and
		// those runs must stay no-ops.
		if (lastResetConfigKeyRef.current === playbackConfigKey) return;

		lastResetConfigKeyRef.current = playbackConfigKey;
		const video = videoRef.current;
		const localOffset = video ? video.currentTime : 0;
		const currentPos = timeStore.getTime();

		const hasValidBuffer = video && currentPos > 0 ? hasBufferAt(video, localOffset) : false;

		if (currentPos > 0) {
			lastPositionBeforeConfigChangeRef.current = currentPos;
		}

		if (!hasValidBuffer) {
			streamStartTimeRef.current = 0;
			pendingSeekPositionRef.current = null;
			// react-doctor-disable-next-line react-doctor/no-adjust-state-on-prop-change
			applyTime(0);
			// react-doctor-disable-next-line react-doctor/no-adjust-state-on-prop-change
			setBufferedRanges([]);
			// react-doctor-disable-next-line react-doctor/no-adjust-state-on-prop-change
			setCanPlay(false);
			// react-doctor-disable-next-line react-doctor/no-adjust-state-on-prop-change
			setIsBuffering(true);
			// react-doctor-disable-next-line react-doctor/no-adjust-state-on-prop-change
			setPlayerErrorState(false);
			// react-doctor-disable-next-line react-doctor/no-adjust-state-on-prop-change
			setIsDiagnosticsOpen(false);
			hasStartedInitialResumeRef.current = false;
			hasAppliedInitialResumeRef.current = false;
		} else {
			// react-doctor-disable-next-line react-doctor/no-adjust-state-on-prop-change
			setPlayerErrorState(false);
			hasStartedInitialResumeRef.current = false;
		}
	}, [applyTime, playbackConfigKey, setBufferedRanges, timeStore, videoRef]);

	// -------------------------------------------------------------------------
	// Restore playback position (after playlist reload or seek)
	// -------------------------------------------------------------------------

	const restorePlaybackPosition = useCallback(() => {
		const pendingPosition = pendingSeekPositionRef.current;
		const position = pendingPosition ?? timeStore.getTime();
		const video = videoRef.current;
		if (shouldSkipRestore(pendingPosition, position, restoredPlaybackConfigRef.current, playbackConfigKey, video)) return;

		const localOffset = Math.max(0, position - streamStartTimeRef.current);
		if (Math.abs(video.currentTime - localOffset) > 0.5) {
			video.currentTime = localOffset;
		}

		applyTime(position);
		pendingSeekPositionRef.current = null;
		restoredPlaybackConfigRef.current = playbackConfigKey;
		if (pendingPosition !== null) {
			hasAppliedInitialResumeRef.current = true;
			announcePlayerChange(m.player_a11y_resumed({ position: formatTime(position) }));
		}
	}, [applyTime, playbackConfigKey, timeStore, videoRef]);

	useEffect(() => {
		restorePlaybackPosition();
	}, [restorePlaybackPosition]);

	// -------------------------------------------------------------------------
	const lastSyncedPositionRef = useRef<number | null>(null);
	const lastForcedSaveAtRef = useRef(0);

	const syncPlaybackProgress = useCallback(
		async (force = false) => {
			const position = timeStore.getTime();
			// Tab close fires pagehide + beforeunload AND the unmount cleanup — one save
			// per burst is enough (same position, same payload).
			if (shouldSkipProgressSync(position, force, lastSyncedPositionRef.current, lastForcedSaveAtRef.current)) return;

			if (force) lastForcedSaveAtRef.current = Date.now();

			lastSyncedPositionRef.current = position;
			try {
				await savePlaybackProgress(mediaFileId, position, {
					audioStreamIndex: settingsRef.current.audioStreamIndex,
					// Explicit null: "subtitles off" must overwrite the saved per-title id
					// (undefined would be dropped from the JSON body and keep the old value).
					subtitleId: selectedSubtitleIdRef.current ?? null,
					audioLanguage: audioLanguageRef.current,
					subtitleLanguage: subtitleLanguageRef.current,
				});
				await Promise.all([
					queryClient.invalidateQueries({ queryKey: mePlaybackKeys.continueWatching() }),
					queryClient.invalidateQueries({ queryKey: mePlaybackKeys.progressAll() }),
					queryClient.invalidateQueries({ queryKey: seasonKeys.progressAll() }),
					queryClient.invalidateQueries({ queryKey: mePlaybackKeys.suggestionsAll() }),
					queryClient.invalidateQueries({ queryKey: watchedHistoryKeys.listAll() }),
					queryClient.invalidateQueries({ queryKey: episodeKeys.seriesProgress(mediaFile.metadataId) }),
				]);
			} catch (error) {
				console.error("Failed to sync playback progress:", error);
			}
		},
		[mediaFile.metadataId, mediaFileId, queryClient, timeStore],
	);

	const navigate = useNavigate();
	const location = useLocation();
	// The route guards below read the router's pathname through this mirror
	// instead of `window.location`: the boolean is recomputed with every
	// commit, and the ref keeps it readable from detached/async callbacks
	// (heartbeat, recovery, termination) that outlive the render.
	const isOnPlayerRoute = useLocation({ select: (candidate) => candidate.pathname.startsWith("/player") });
	const isOnPlayerRouteRef = useRef(isOnPlayerRoute);
	useEffect(() => {
		isOnPlayerRouteRef.current = isOnPlayerRoute;
	}, [isOnPlayerRoute]);

	const leavePlayer = useCallback(async () => {
		if (document.fullscreenElement) {
			try {
				await document.exitFullscreen();
			} catch (error: unknown) {
				console.error(error);
			}
		}

		try {
			await syncPlaybackProgress(true);
		} catch (error) {
			console.error("Failed to sync playback progress before leaving player:", error);
		}

		if (shouldGoBack()) {
			window.history.back();
		} else {
			// Player opened in a fresh tab — no history to go back to.
			await navigate({ to: "/" });
		}
	}, [navigate, syncPlaybackProgress]);

	const handleSessionTerminated = useCallback(
		(reason?: string) => {
			if (!isMountedRef.current || isTerminatedRef.current) return;

			isTerminatedRef.current = true;
			if (videoRef.current) {
				videoRef.current.pause();
				videoRef.current.removeAttribute("src");
				videoRef.current.load();
			}

			if (hlsRef.current) {
				hlsRef.current.destroy();
				hlsRef.current = null;
			}

			if (isOnPlayerRouteRef.current) {
				const message = sessionTerminatedMessage(reason);
				toast.error(message, { duration: 6000 });
				detach(() => syncPlaybackProgress(true));
				detach(leavePlayer);
			}
		},
		[leavePlayer, syncPlaybackProgress, videoRef],
	);

	// -------------------------------------------------------------------------
	// Session expiry recovery
	// -------------------------------------------------------------------------

	// Local helper (fresh function scope) so the ref freshness checks in the
	// recovery path are not skewed by earlier narrowing in the same function.
	const surfaceRecoveryFailure = useCallback(() => {
		if (!isMountedRef.current || isTerminatedRef.current) return;

		// Surface the failure instead of hanging on the loading spinner — the
		// error overlay's m.admin_resume() button re-runs this recovery.
		setPlayerErrorState(true);
	}, []);

	const reconnectAfterSessionExpiry = useCallback(
		async (options?: { manual?: boolean }) => {
			if (!isMountedRef.current || isRecoveringSessionRef.current || isTerminatedRef.current) return;

			if (!isOnPlayerRouteRef.current) return;

			// A fresh session cannot fix a stream the browser cannot decode: automatic recovery
			// used to loop (create session, fail, release, create...) until the server answered
			// 429. After a few attempts in a short window, stop and let the user retry by hand.
			const now = Date.now();
			const recent = recoveryTimestampsRef.current.filter((at) => now - at < RECOVERY_WINDOW_MS);
			if (options?.manual) recoveryTimestampsRef.current = [];
			else if (recent.length >= MAX_AUTOMATIC_RECOVERIES) {
				recoveryTimestampsRef.current = recent;
				surfaceRecoveryFailure();

				return;
			} else recoveryTimestampsRef.current = [...recent, now];

			isRecoveringSessionRef.current = true;
			try {
				let currentPos = timeStore.getTime();
				if (currentPos <= 0) {
					currentPos =
						lastPositionBeforeConfigChangeRef.current > 0 ? lastPositionBeforeConfigChangeRef.current : initialPositionRef.current;
				}

				if (currentPos > 0) {
					lastPositionBeforeConfigChangeRef.current = currentPos;
					try {
						await savePlaybackProgress(mediaFileId, currentPos, {
							audioStreamIndex: settingsRef.current.audioStreamIndex,
							subtitleId: selectedSubtitleIdRef.current ?? null,
							audioLanguage: audioLanguageRef.current,
							subtitleLanguage: subtitleLanguageRef.current,
						});
					} catch {
						// Ignore network errors when saving before reconnect
					}
				}

				hasStartedInitialResumeRef.current = false;
				await onSessionExpiredRef.current();
			} catch (err) {
				const error = toPlaybackError(err);
				if (isForbiddenPlaybackError(error)) {
					handleSessionTerminated(error.code);
				} else {
					surfaceRecoveryFailure();
				}
			}

			isRecoveringSessionRef.current = false;
		},
		[handleSessionTerminated, mediaFileId, surfaceRecoveryFailure, timeStore],
	);

	// -------------------------------------------------------------------------
	// Time update — rAF-batched to avoid flooding React with every frame
	// -------------------------------------------------------------------------

	const rafIdRef = useRef(0);
	const heartbeatInFlightRef = useRef(false);

	const updatePlaybackTime = (videoCurrentTime: number) => {
		const safeVideoTime = typeof videoCurrentTime === "number" && Number.isFinite(videoCurrentTime) ? Math.max(0, videoCurrentTime) : 0;
		const absoluteTime = streamStartTimeRef.current + safeVideoTime;
		// The store owns the playhead: the tick moves its authoritative time at
		// once (heartbeat/progress reads stay current), subscribers publish on
		// the next frame. Publishing reads getTime() back, so a seek landing in
		// between cannot be rewound by this frame.
		timeStore.setPending(absoluteTime);
		// Playback that actually moves is not a recovery loop; a flaky link may recover many times over a long film.
		if (safeVideoTime >= RECOVERY_RESET_PLAYBACK_SECONDS && recoveryTimestampsRef.current.length > 0) recoveryTimestampsRef.current = [];
		if (!rafIdRef.current) {
			rafIdRef.current = requestAnimationFrame(() => {
				rafIdRef.current = 0;
				applyTime(timeStore.getTime());
			});
		}
	};

	const getAbsoluteTime = (videoCurrentTime: number) => streamStartTimeRef.current + videoCurrentTime;

	// -------------------------------------------------------------------------
	// Seek
	// -------------------------------------------------------------------------

	const pendingSeekAbortRef = useRef<AbortController | null>(null);
	const seekRequestIdRef = useRef(0);

	// The shared post-seek play attempt: a blocked autoplay pauses instead of throwing.
	const playAfterSeek = useCallback((video: HTMLVideoElement) => {
		detach(async () => {
			try {
				await video.play();
			} catch (err: unknown) {
				console.warn("Autoplay was blocked or deferred:", err);
				setIsPaused(true);
			}
		});
	}, []);

	// The target already sits in a buffered range: land the playhead locally, no server round-trip.
	const applyBufferedSeek = useCallback(
		(video: HTMLVideoElement, targetPosition: number, localOffset: number) => {
			if (needsTimeAdjustment(video.currentTime, localOffset)) {
				video.currentTime = localOffset;
			}

			applyTime(targetPosition);
			pendingSeekPositionRef.current = null;
			setCanPlay(true);
			setIsBuffering(false);
			if (isInitialResumePending(initialPositionRef.current, hasAppliedInitialResumeRef.current)) {
				// This seek was the initial resume — no later canplay will start
				// playback, so do it here (mirrors the reusedBuffer path). A user
				// pause pressed before the resume landed must stick.
				hasAppliedInitialResumeRef.current = true;
				if (userPlayIntentRef.current) {
					playAfterSeek(video);
				}
			}
		},
		[applyTime, playAfterSeek],
	);

	// The server reused its buffer: land on the returned position inside the existing stream.
	const applyReusedBufferSeek = useCallback(
		(video: HTMLVideoElement | null, response: Awaited<ReturnType<typeof seekPlaybackSession>>) => {
			if (!video) {
				pendingSeekPositionRef.current = response.position;
				setCanPlay(false);
				setPlaylistRevision((revision) => revision + 1);
				detach(() => refetchTranscodeProgressRef.current());

				return;
			}

			const localOffset = Math.max(0, response.position - response.startTime);
			pendingSeekPositionRef.current = null;
			if (needsTimeAdjustment(video.currentTime, localOffset)) {
				video.currentTime = localOffset;
			}

			setCanPlay(true);
			if (isInitialResumePending(initialPositionRef.current, hasAppliedInitialResumeRef.current)) {
				// This seek is the initial resume and took the no-reload path —
				// no later canplay will start playback, so do it here. A user
				// pause pressed before the resume landed must stick.
				hasAppliedInitialResumeRef.current = true;
				setIsBuffering(false);
				if (canAutoPlayAfterReload(userPlayIntentRef.current, isMountedRef.current, isTerminatedRef.current)) {
					playAfterSeek(video);
				}
			} else {
				setIsBuffering(false);
			}
		},
		[playAfterSeek],
	);

	// The server wiped and restarted transcodes/<sessionId>: drop the stale cached
	// ranges (they would make isSafeSeek trust a range that no longer exists) and
	// reload the playlist until the poll repopulates them.
	const applyStreamReloadSeek = useCallback(
		(position: number) => {
			clearTranscodedRanges();
			pendingSeekPositionRef.current = position;
			setPlaylistRevision((revision) => revision + 1);
			detach(() => refetchTranscodeProgressRef.current());
		},
		[clearTranscodedRanges],
	);

	const seek = useCallback(
		async (position: number) => {
			const duration = mediaFile.duration ?? position;
			const targetPosition = Math.max(0, Math.min(position, duration));
			if (isNoOpSeek(targetPosition, timeStore.getTime(), canPlay)) return;

			pendingSeekAbortRef.current?.abort();
			const controller = new AbortController();
			pendingSeekAbortRef.current = controller;
			const requestId = ++seekRequestIdRef.current;

			const video = videoRef.current;
			const targetLocalOffset = video ? targetPosition - streamStartTimeRef.current : -1;

			// Target sits in browser buffer or server transcoded ranges → seek locally;
			// a server round-trip risks a full stream reload for a skip existing data can serve.
			if (
				video &&
				targetLocalOffset >= 0 &&
				canSeekWithinBuffer(video, targetPosition, streamStartTimeRef.current, transcodedRangesRef.current)
			) {
				applyBufferedSeek(video, targetPosition, Math.max(0, targetLocalOffset));

				return;
			}

			const currentLocalOffset = video ? video.currentTime : 0;
			const currentAbsolutePos = streamStartTimeRef.current + currentLocalOffset;

			let browserHasBufferForCurrent = false;
			if (video && Math.abs(targetPosition - currentAbsolutePos) < 2) {
				browserHasBufferForCurrent = hasBufferAt(video, currentLocalOffset);
			}

			if (!browserHasBufferForCurrent) {
				pendingSeekPositionRef.current = targetPosition;
				applyTime(targetPosition);
				setIsBuffering(true);
			}

			try {
				const response = await seekPlaybackSession(sessionId, targetPosition, controller.signal);
				if (isStaleSeekRequest(controller.signal.aborted, requestId, seekRequestIdRef.current)) return;

				streamStartTimeRef.current = response.startTime;
				applyTime(response.position);

				if (response.reusedBuffer) {
					applyReusedBufferSeek(video, response);
				} else {
					applyStreamReloadSeek(response.position);
				}
			} catch (error) {
				if (isStaleSeekRequest(controller.signal.aborted, requestId, seekRequestIdRef.current)) return;

				pendingSeekPositionRef.current = null;
				setIsBuffering(false);
				toastError(m.player_seek_failed(), error);
				throw error;
			}
		},
		[
			applyBufferedSeek,
			applyReusedBufferSeek,
			applyStreamReloadSeek,
			applyTime,
			canPlay,
			mediaFile.duration,
			sessionId,
			timeStore,
			videoRef,
		],
	);

	// -------------------------------------------------------------------------
	// Initial resume (once canPlay fires for the first time)
	// -------------------------------------------------------------------------

	useEffect(() => {
		if (!canPlay || hasStartedInitialResumeRef.current) return;

		const resumePosition = lastPositionBeforeConfigChangeRef.current > 0 ? lastPositionBeforeConfigChangeRef.current : initialPosition;
		if (resumePosition <= 0) return;

		hasStartedInitialResumeRef.current = true;
		// react-doctor-disable-next-line react-doctor/no-pass-live-state-to-parent
		detach(async () => {
			try {
				await seek(resumePosition);
			} catch (error: unknown) {
				// Release the hold and start from the beginning rather than staying stuck.
				hasAppliedInitialResumeRef.current = true;
				console.error("Initial resume seek failed:", error);
				const video = videoRef.current;
				if (video && userPlayIntentRef.current) {
					try {
						await video.play();
					} catch (playError: unknown) {
						console.warn("Autoplay was blocked or deferred:", playError);
						setIsPaused(true);
					}
				}
			}
		});
	}, [canPlay, initialPosition, seek, videoRef]);

	// -------------------------------------------------------------------------
	// Heartbeat & teardown
	// -------------------------------------------------------------------------

	const sendHeartbeat = () => {
		if (!isMountedRef.current || isTerminatedRef.current || heartbeatInFlightRef.current || isRecoveringSessionRef.current) return;

		if (!isOnPlayerRouteRef.current) return;

		// One request for liveness + piggy-backed progress — the server persists
		// the position (and subtitle/audio selection) with the heartbeat. The
		// in-flight guard matters because the SDK timeout is longer than this
		// interval, so a slow link would otherwise stack overlapping requests.
		heartbeatInFlightRef.current = true;
		detach(async () => {
			try {
				await reelvault.playbackSessions.keepAlive(sessionId, {
					position: timeStore.getTime(),
					subtitleId: selectedSubtitleIdRef.current ?? null,
					audioStreamIndex: settingsRef.current.audioStreamIndex,
					duration: mediaFile.duration ?? null,
					isPaused,
				});
				heartbeatInFlightRef.current = false;
			} catch (err: unknown) {
				heartbeatInFlightRef.current = false;
				if (!isMountedRef.current) return;

				const error = toPlaybackError(err);
				if (isForbiddenPlaybackError(error)) {
					handleSessionTerminated(error.code);

					return;
				}

				console.warn("Heartbeat keepAlive failed, reconnecting...", err);
				detach(reconnectAfterSessionExpiry);
			}
		});
	};

	const sendHeartbeatRef = useRef(sendHeartbeat);
	useEffect(() => {
		sendHeartbeatRef.current = sendHeartbeat;
	});

	// The heartbeat is the only channel that publishes pause/position to remote
	// controls; waiting for the next 10 s tick made remote play/pause feel broken.
	const previousIsPausedRef = useRef(isPaused);
	useEffect(() => {
		if (previousIsPausedRef.current === isPaused) return;

		previousIsPausedRef.current = isPaused;
		sendHeartbeatRef.current();
	}, [isPaused]);

	useInterval({
		callback: sendHeartbeat,
		// A malformed/legacy server value must not turn into a tight loop.
		delay: Math.max(MIN_HEARTBEAT_INTERVAL_MS, session.heartbeatIntervalMs ?? HEARTBEAT_INTERVAL_MS),
	});

	const lastProgressFlushAtRef = useRef(0);

	/**
	 * One departure (tab close, navigate away, unmount) can fire visibilitychange,
	 * pagehide, beforeunload AND the effect cleanup — collapse those into a single
	 * forced save within a short window.
	 */
	const flushProgressOnce = useCallback((): Promise<void> => {
		const now = Date.now();
		if (now - lastProgressFlushAtRef.current < PROGRESS_FLUSH_DEDUPE_MS) return Promise.resolve();

		lastProgressFlushAtRef.current = now;

		return syncPlaybackProgress(true);
	}, [syncPlaybackProgress]);

	useEffect(() => {
		const video = videoRef.current;
		const handleVisibilityChange = () => {
			if (!isMountedRef.current) return;

			if (document.visibilityState === "hidden") {
				// Hidden-tab timers get throttled (to ~1/min or worse when paused) — the
				// piggy-backed save here must not depend on the interval firing on time.
				detach(() => flushProgressOnce());
				detach(() => reelvault.playbackSessions.keepAlive(sessionId));
			} else {
				if (isTerminatedRef.current) return;

				if (!isOnPlayerRouteRef.current) return;

				detach(async () => {
					try {
						await reelvault.playbackSessions.keepAlive(sessionId);
					} catch (err: unknown) {
						if (!isMountedRef.current) return;

						const error = toPlaybackError(err);
						if (isForbiddenPlaybackError(error)) {
							handleSessionTerminated(error.code);

							return;
						}

						console.warn("Session expired while tab was hidden, reconnecting...", err);
						detach(reconnectAfterSessionExpiry);
					}
				});
			}
		};

		const handlePageHide = () => {
			detach(() => flushProgressOnce());
		};

		document.addEventListener("visibilitychange", handleVisibilityChange);
		window.addEventListener("pagehide", handlePageHide);
		window.addEventListener("beforeunload", handlePageHide);

		return () => {
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			window.removeEventListener("pagehide", handlePageHide);
			window.removeEventListener("beforeunload", handlePageHide);
			pendingSeekAbortRef.current?.abort();
			pendingSeekAbortRef.current = null;
			if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);

			if (video) {
				video.pause();
				video.removeAttribute("src");
				video.load();
			}

			if (hlsRef.current) {
				hlsRef.current.destroy();
				hlsRef.current = null;
			}

			// syncPlaybackProgress already invalidates the four playback families on
			// a successful save; invalidating them again here doubled every exit.
			detach(() => flushProgressOnce());
		};
	}, [flushProgressOnce, handleSessionTerminated, reconnectAfterSessionExpiry, sessionId, videoRef]);

	// -------------------------------------------------------------------------
	// Navigation & episodes
	// -------------------------------------------------------------------------

	const isCollectionMode = Boolean(location.search.collection);
	const collectionId = location.search.collectionId;

	const collectionDetailsQuery = useCollectionDetails(collectionId ?? "");
	const sortMode = resolveSortMode(collectionDetailsQuery.data);
	const collectionQuery = useMetadataCollection(collectionId ?? undefined, COLLECTION_ITEMS_SORT[sortMode]);
	const collectionItems = resolveCollectionItems(collectionQuery.data);

	const currentMovieIndex = currentMovieIndexIn(isCollectionMode, collectionItems, mediaFile.metadataId);
	const nextMovieItem = nextMovieItemIn(isCollectionMode, collectionItems, currentMovieIndex);

	const nextMovieSuggestionQuery = usePlaybackSuggestion(nextMovieItem?.id ?? "");
	const nextMovieMediaFileId = nextMovieSuggestionQuery.data?.suggestion?.mediaFileId;

	// Both the current episode and the next target are facts the server owns —
	// the client never sorts the show to find them. The episode's next neighbour
	// comes from the episode-neighbors resource (effective order); getSeriesUpNext
	// starts at the resume/first-unwatched point, so it stays the overlay's queue.
	const currentEpisode = toCurrentEpisodeInfo(episodeQuery.data, seasonsQuery.data?.data ?? []);
	const serverNextEpisode = toNextEpisodeSuggestion(neighborsQuery.data?.next, {
		seriesTitle: metadataQuery.data?.title,
		year: releaseYearOf(metadataQuery.data?.releaseDate),
	});

	// Stable identity: the ref-sync effect below must not re-fire on unrelated renders.
	const nextEpisode = useMemo(
		() =>
			resolveNextEpisode({
				isCollectionMode,
				nextMovieItem,
				nextMovieMediaFileId,
				currentMovieIndex,
				collectionId,
				serverNextEpisode,
			}),
		[collectionId, currentMovieIndex, isCollectionMode, nextMovieItem, nextMovieMediaFileId, serverNextEpisode],
	);

	const nextEpisodeRef = useRef(nextEpisode);
	useEffect(() => {
		nextEpisodeRef.current = nextEpisode;
	}, [nextEpisode]);

	const profilePreferencesRef = useRef(profilePreferences);
	useEffect(() => {
		profilePreferencesRef.current = profilePreferences;
	}, [profilePreferences]);

	const playNextEpisode = () => {
		if (!isMountedRef.current) return;

		if (!isOnPlayerRouteRef.current) return;

		const targetEpisode = nextEpisodeRef.current;
		if (!targetEpisode?.mediaFileId) return;

		// The controller instance survives the /player/$id param change — without
		// this the previous episode's pause intent would keep the next one paused.
		userPlayIntentRef.current = true;
		detach(() => syncPlaybackProgress(true));
		// The next target can carry collection context (`?collection=true&collectionId=…`); keep it.
		const { cleanId, search } = resolveNextEpisodeTarget(targetEpisode.mediaFileId);
		detach(() =>
			navigate({
				to: "/player/$id",
				params: { id: cleanId },
				search: { ...search, ...resumePlaySearch(targetEpisode.resumePositionSeconds) },
				replace: true,
			}),
		);
	};

	const onMediaEnd = () => {
		if (!isMountedRef.current) return;

		if (!isOnPlayerRouteRef.current) return;

		detach(() => syncPlaybackProgress(true));
		// "Stop after this episode" sleep timer: stay on the ended episode instead of advancing or leaving.
		if (consumeSleepAfterEpisode()) return;

		const prefs = profilePreferencesRef.current;
		if (prefs?.autoplay && nextEpisodeRef.current?.mediaFileId && !isNextEpisodeDismissedRef.current) {
			playNextEpisode();
		} else if (!nextEpisodeRef.current?.mediaFileId) {
			detach(leavePlayer);
		}
	};

	// -------------------------------------------------------------------------
	// Markers
	// -------------------------------------------------------------------------

	// -------------------------------------------------------------------------
	// Playhead writes — single entry point for every time transition (tick,
	// seek, restore, reset). Pushes to the external store and detects marker
	// enter/exit; React state updates only on those transitions.
	// -------------------------------------------------------------------------

	useEffect(() => {
		timeStore.setDuration(mediaFile.duration ?? 0);
	}, [timeStore, mediaFile.duration]);

	const activeMarker = resolveActiveMarker(markers, activeMarkerId);

	const skipActiveMarker = () => {
		if (activeMarker) {
			detach(() => seek(activeMarker.endSeconds));
		}
	};

	const lastAutoSkippedMarkerIdRef = useRef<string | null>(null);

	const replayRecap = () => {
		const recap = findRecapMarker(markers, mediaFileId);
		if (!recap) return;

		// One-shot override: treating this marker as already handled keeps the
		// entry effect from auto-skipping this replay. Leaving the recap clears
		// the guard, so a later entry still follows the profile preference.
		lastAutoSkippedMarkerIdRef.current = recap.id;
		detach(() => seek(recap.startSeconds));
	};

	useEffect(() => {
		if (!(activeMarker && canPlay)) return;

		if (
			shouldAutoSkipMarker({
				marker: activeMarker,
				autoSkipIntro: profilePreferences?.autoSkipIntro,
				autoSkipCredits: profilePreferences?.autoSkipCredits,
				autoSkipRecap: profilePreferences?.autoSkipRecap,
				lastAutoSkippedMarkerId: lastAutoSkippedMarkerIdRef.current,
			})
		) {
			lastAutoSkippedMarkerIdRef.current = activeMarker.id;
			// react-doctor-disable-next-line react-doctor/no-pass-live-state-to-parent
			detach(() => seek(activeMarker.endSeconds));
		}
	}, [
		activeMarker,
		canPlay,
		profilePreferences?.autoSkipCredits,
		profilePreferences?.autoSkipIntro,
		profilePreferences?.autoSkipRecap,
		seek,
	]);

	useEffect(() => {
		if (!activeMarker) {
			lastAutoSkippedMarkerIdRef.current = null;
		}
	}, [activeMarker]);

	// -------------------------------------------------------------------------
	// Remote playback commands via WebSocket
	// -------------------------------------------------------------------------

	// Commands are routed only to WS clients subscribed to the HLS session id —
	// without this the player never receives its own remote commands.
	useEffect(() => {
		if (!sessionId) return noopCleanup;

		if (profileId) realtimeConnection.setProfileId(profileId);

		realtimeConnection.subscribeToSession(sessionId);

		return () => realtimeConnection.unsubscribeFromSession(sessionId);
	}, [sessionId, profileId]);

	useRealtimeEvent<{ sessionId?: string; command?: PlaybackCommand }>("playback:command", (data) => {
		if (data.sessionId === sessionId && data.command) {
			const cmd = data.command;
			switch (cmd.type) {
				case "play": {
					const video = videoRef.current;
					if (video) {
						userPlayIntentRef.current = true;
						detach(() => video.play());
					}

					break;
				}
				case "pause":
					userPlayIntentRef.current = false;
					videoRef.current?.pause();
					break;
				case "seek":
					if (typeof cmd.position === "number") {
						const targetPosition = cmd.position;
						detach(async () => {
							await seek(targetPosition);
							sendHeartbeatRef.current();
						});
					} else if (typeof cmd.relative === "number") {
						const targetTime = Math.max(0, timeStore.getTime() + cmd.relative);
						detach(async () => {
							await seek(targetTime);
							sendHeartbeatRef.current();
						});
					}

					break;
				case "stop":
					handleSessionTerminated();
					break;
				case "setVolume":
					if (typeof cmd.volume === "number") {
						setVolume(cmd.volume);
					}

					break;
				default:
					break;
			}
		}
	});

	useRealtimeEvent<{ sessionId?: string; startTime?: number }>("playback:session:seeked", (data) => {
		if (data.sessionId !== sessionId || typeof data.startTime !== "number") return;

		if (Math.abs(data.startTime - streamStartTimeRef.current) < 0.05) return;

		// The server restarted the stream on its own (out-of-window segment request) —
		// adopt the new timeline origin and reload the manifest at the live position.
		streamStartTimeRef.current = data.startTime;
		// The encode restarted at the new origin: stale server ranges must not keep
		// drawing on the bar (or feeding isSafeSeek) until the next poll repopulates.
		clearTranscodedRanges();
		pendingSeekPositionRef.current = timeStore.getTime();
		setPlaylistRevision((revision) => revision + 1);
	});

	useRealtimeEvent<{ sessionId?: string; mediaFileId?: string; reason?: string }>("playback:session:terminated", (data) => {
		// Only this session's teardown ends playback here — another device watching
		// the same title must not kill our stream.
		if (data.sessionId === sessionId) {
			handleSessionTerminated(data.reason);
		}
	});

	// -------------------------------------------------------------------------
	// Memoized context slices
	// -------------------------------------------------------------------------

	const status = useMemo(() => ({ canPlay, isBuffering, playerError, isPaused }), [canPlay, isBuffering, playerError, isPaused]);

	// Function, not a bare ref write from consumers: hook-returned objects are
	// immutable to the React Compiler lint, and navigation call sites (drawer,
	// footer) hold no local ref to write through.
	const setUserPlayIntent = (playing: boolean) => {
		userPlayIntentRef.current = playing;
	};

	// Consumers clear the flag on recovery; only a real failure needs to be spoken.
	const setPlayerError = (failed: boolean) => {
		setPlayerErrorState(failed);
		if (failed) announcePlayerChange(m.player_a11y_error());
	};

	const actions = {
		videoRef,
		hlsRef,
		userPlayIntentRef,
		volumeStateRef,
		setUserPlayIntent,
		seek,
		restorePlaybackPosition,
		isPlaybackHeld,
		syncPlaybackProgress,
		onMediaEnd,
		updatePlaybackTime,
		getAbsoluteTime,
		refreshBufferedRanges,
		setCanPlay,
		setIsBuffering,
		setIsPaused,
		setPlayerError,
		setVolume,
		setMuted,
		setPlaybackRate,
		reconnectAfterSessionExpiry,
		handleSessionTerminated,
	};

	const { subtitleSize, subtitlePosition, subtitleColor, subtitleBackground } = resolveSubtitleStyle(profilePreferences);

	const updateSubtitlePreferences = async (prefs: Partial<SubtitlePreferences>) => {
		if (!profileId) return;

		// Through the same per-profile queue as the settings menu's immediate
		// saves: a subtitle echo can no longer land after (and undo) a queued
		// autoplay change, nor two rapid subtitle picks undo each other.
		try {
			await writeProfilePreferencesPatch(queryClient, profileId, prefs);
		} catch (error) {
			toastError(m.toast_preferences_save_failed(), error);
		}
	};

	const subtitlesValue = {
		subtitles,
		isSubtitlesLoading: subtitlesQuery.isPending,
		selectedSubtitleId,
		setSelectedSubtitleId,
		selectedSubtitle,
		subtitleContent: subtitleContentQuery.data,
		subtitleLanguage,
		preferredSubtitleLanguages,
		setSubtitleLanguage,
		subtitleCandidates,
		downloadingCandidateId,
		isSearchingSubtitles: subtitleSearchMutation.isPending,
		isSearchError: subtitleSearchMutation.isError,
		isDownloadingSubtitle,
		isDownloadError,
		searchSubtitles: subtitleSearchMutation.mutate,
		downloadSubtitle,
		subtitleSize,
		subtitlePosition,
		subtitleColor,
		subtitleBackground,
		updateSubtitlePreferences,
		subtitleOffset,
		setSubtitleOffset,
		adjustSubtitleOffset,
	};

	const diagnosticsToggle = {
		isOpen: isDiagnosticsOpen,
		toggle: () => setIsDiagnosticsOpen((prev) => !prev),
		close: () => setIsDiagnosticsOpen(false),
	};

	const diagnosticsData = {
		diagnostics: diagnosticsQuery.data,
		isPending: diagnosticsQuery.isPending,
		isError: diagnosticsQuery.isError,
	};

	const nextEpisodeValue = {
		currentEpisode,
		nextEpisode,
		playNextEpisode,
		isNextEpisodeDismissed,
		setIsNextEpisodeDismissed,
		autoplay: profilePreferences?.autoplay ?? false,
	};

	const markersValue = { markers, activeMarker, skipActiveMarker, replayRecap };

	return {
		playlistRevision,
		status,
		// Two distinct signals: transcodedRanges = server transcode progress (can span
		// hours), bufferedRanges = what hls.js actually appended to video.buffered.
		transcodedRanges,
		transcodeProgressPercent: transcodeProgressQuery.data?.progressPercent ?? null,
		bufferedRanges,
		actions,
		subtitles: subtitlesValue,
		diagnosticsToggle,
		diagnosticsData,
		nextEpisode: nextEpisodeValue,
		markers: markersValue,
		chapters: chaptersQuery.data ?? EMPTY_CHAPTERS,
		seasons: seasonsQuery.data?.data ?? [],
	};
}
