import type { MediaFileWithRelation, MediaMarker, PlaybackDiagnostics, ProfilePreferences, SmartPlaySuggestion } from "@reelvault/sdk";
import type { MediaFileChapter } from "@reelvault/sdk/client";
import type { SessionQueueResponse } from "@reelvault/sdk/common";
import type Hls from "hls.js";
import {
	type Context,
	createContext,
	type ReactNode,
	type RefObject,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";

import { useMePermissions } from "@/client/hooks/use-viewer";
import { toSorted } from "@/utils/compat";

import { usePlayerCastController } from "./hooks/use-player-cast";
import { type PlayerVolumeState, usePlayerController, usePlayerVolumeState } from "./hooks/use-player-controller.hook";
import { resetAudioDelayForMedia } from "./utils/player-audio-delay";
import { isCastEnabled } from "./utils/player-cast";
import { createPlayerTimeStore, type PlayerTimeStore } from "./utils/player-time-store";
import type { BufferedRange } from "./utils/player-utils";
import type {
	CurrentEpisodeInfo,
	PlaybackSettings,
	PlaybackSettingsActions,
	PlayerMediaFile,
	SubtitleBackground,
	SubtitleCandidate,
	SubtitleColor,
	SubtitleOption,
	SubtitlePosition,
	SubtitlePreferences,
	SubtitleSize,
} from "./utils/player.types";

// ---------------------------------------------------------------------------
// Helper: creates a typed context + hook with a built-in guard.
// ---------------------------------------------------------------------------

function createPlayerContext<T>(displayName: string) {
	const context = createContext<T | null>(null);
	context.displayName = displayName;

	return context;
}

function useRequiredPlayerContext<T>(context: Context<T | null>, displayName: string): T {
	const value = useContext(context);
	if (!value) throw new Error(`${displayName} must be used within a PlayerProvider`);

	return value;
}

// ---------------------------------------------------------------------------
// Time: updates on (roughly) every animation frame during playback.
//
// The playhead lives in an external store (player-time-store), NOT in React
// state — pushing ~4 updates/s through context would re-render every provider
// consumer. usePlayerTime subscribes per component, so only the progress bar,
// subtitle overlay, markers and plugin bridges tick; the chrome stays still.
// ---------------------------------------------------------------------------

interface PlayerTimeValue {
	currentTime: number;
	finishTime: string;
}

const PlayerTimeStoreContext = createPlayerContext<PlayerTimeStore>("PlayerTimeStore");

export function usePlayerTimeStore(): PlayerTimeStore {
	return useRequiredPlayerContext(PlayerTimeStoreContext, "PlayerTimeStore");
}

export function usePlayerTime(): PlayerTimeValue {
	const store = usePlayerTimeStore();

	return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

// ---------------------------------------------------------------------------
// Status: playback readiness, buffering, volume, rate.
// ---------------------------------------------------------------------------

interface PlayerStatusValue {
	canPlay: boolean;
	isBuffering: boolean;
	playerError: boolean;
	pendingChange: PendingChange | null;
	isPaused: boolean;
}

// ---------------------------------------------------------------------------
// Volume: own context so the equalizer, settings menu and footer react to
// volume/mute/rate changes without re-rendering on buffering, errors or any
// other controller state (and vice versa). The provider owns the state.
// ---------------------------------------------------------------------------

export interface PlayerVolumeValue {
	volume: number;
	isMuted: boolean;
	playbackRate: number;
}

const PlayerVolumeContext = createPlayerContext<PlayerVolumeValue>("usePlayerVolume");

export function usePlayerVolume(): PlayerVolumeValue {
	return useRequiredPlayerContext(PlayerVolumeContext, "usePlayerVolume");
}

const PlayerStatusContext = createPlayerContext<PlayerStatusValue>("usePlayerStatus");

export function usePlayerStatus(): PlayerStatusValue {
	return useRequiredPlayerContext(PlayerStatusContext, "usePlayerStatus");
}

const PlayerPausedContext = createPlayerContext<boolean>("usePlayerPaused");

/** Only the paused flag, for components that manage controls visibility without following buffering/error state. */
export function usePlayerPaused(): boolean {
	const value = useContext(PlayerPausedContext);
	if (value === null) throw new Error("usePlayerPaused must be used within a PlayerProvider");

	return value;
}

// ---------------------------------------------------------------------------
// Progress ranges: transcoded (server poll) + buffered (video "progress" events).
// ---------------------------------------------------------------------------

interface PlayerProgressRangesValue {
	/** What the server has transcoded/remuxed so far — can span hours. */
	transcodedRanges: BufferedRange[];
	/** Server transcode progress 0-100, null while unknown. */
	transcodeProgressPercent: number | null;
	/** What hls.js actually appended to video.buffered — ~30-60 s ahead of the playhead. */
	bufferedRanges: BufferedRange[];
}

const PlayerProgressRangesContext = createPlayerContext<PlayerProgressRangesValue>("usePlayerProgressRanges");

export function usePlayerProgressRanges(): PlayerProgressRangesValue {
	return useRequiredPlayerContext(PlayerProgressRangesContext, "usePlayerProgressRanges");
}

// ---------------------------------------------------------------------------
// Actions: refs and callbacks used to drive the underlying <video>.
// ---------------------------------------------------------------------------

export interface PlayerActionsValue {
	videoRef: RefObject<HTMLVideoElement | null>;
	hlsRef: RefObject<Hls | null>;
	/** Last explicit user play/pause decision — delayed/auto play paths must respect it. */
	userPlayIntentRef: RefObject<boolean>;
	/** Latest volume slice, readable from event handlers without subscribing to volume context. */
	volumeStateRef: RefObject<PlayerVolumeValue>;
	setUserPlayIntent: (playing: boolean) => void;
	seek: (position: number) => Promise<void>;
	restorePlaybackPosition: () => void;
	isPlaybackHeld: () => boolean;
	syncPlaybackProgress: (force?: boolean) => Promise<void>;
	onMediaEnd: () => void;
	updatePlaybackTime: (videoCurrentTime: number) => void;
	getAbsoluteTime: (videoCurrentTime: number) => number;
	refreshBufferedRanges: () => void;
	setCanPlay: (canPlay: boolean) => void;
	setIsBuffering: (isBuffering: boolean) => void;
	setIsPaused: (isPaused: boolean) => void;
	setPlayerError: (playerError: boolean) => void;
	setVolume: (volume: number) => void;
	setMuted: (muted: boolean) => void;
	setPlaybackRate: (rate: number) => void;
	reconnectAfterSessionExpiry: (options?: { manual?: boolean }) => Promise<void>;
	handleSessionTerminated: (reason?: string) => void;
}

const PlayerActionsContext = createPlayerContext<PlayerActionsValue>("usePlayerActions");

export function usePlayerActions(): PlayerActionsValue {
	return useRequiredPlayerContext(PlayerActionsContext, "usePlayerActions");
}

// ---------------------------------------------------------------------------
// Subtitles: selection, search and download — owned by the subtitle menu.
// ---------------------------------------------------------------------------

interface PlayerSubtitlesValue {
	subtitles: SubtitleOption[];
	isSubtitlesLoading: boolean;
	selectedSubtitleId: string | undefined;
	setSelectedSubtitleId: (subtitleId: string | undefined) => void;
	selectedSubtitle: SubtitleOption | undefined;
	subtitleContent: string | undefined;
	subtitleLanguage: string;
	/** Lower-case language codes the profile prefers, best first. */
	preferredSubtitleLanguages: string[];
	setSubtitleLanguage: (language: string) => void;
	subtitleCandidates: SubtitleCandidate[] | undefined;
	downloadingCandidateId: string | null;
	isSearchingSubtitles: boolean;
	isSearchError: boolean;
	isDownloadingSubtitle: boolean;
	isDownloadError: boolean;
	searchSubtitles: () => void;
	downloadSubtitle: (providerId: string, subtitleId: string) => void;
	subtitleSize: SubtitleSize;
	subtitlePosition: SubtitlePosition;
	subtitleColor: SubtitleColor;
	subtitleBackground: SubtitleBackground;
	updateSubtitlePreferences: (prefs: Partial<SubtitlePreferences>) => Promise<void>;
	subtitleOffset: number;
	setSubtitleOffset: (offset: number) => void;
	adjustSubtitleOffset: (delta: number) => void;
}

const PlayerSubtitlesContext = createPlayerContext<PlayerSubtitlesValue>("usePlayerSubtitles");

export function usePlayerSubtitles(): PlayerSubtitlesValue {
	return useRequiredPlayerContext(PlayerSubtitlesContext, "usePlayerSubtitles");
}

// ---------------------------------------------------------------------------
// Diagnostics: merged toggle + data.
// ---------------------------------------------------------------------------

interface PlayerDiagnosticsValue {
	isOpen: boolean;
	toggle: () => void;
	close: () => void;
	diagnostics: PlaybackDiagnostics | undefined;
	isPending: boolean;
	isError: boolean;
	session: SessionQueueResponse;
}

const PlayerDiagnosticsContext = createPlayerContext<PlayerDiagnosticsValue>("usePlayerDiagnostics");

function usePlayerDiagnostics(): PlayerDiagnosticsValue {
	return useRequiredPlayerContext(PlayerDiagnosticsContext, "usePlayerDiagnostics");
}

export function usePlayerDiagnosticsToggle() {
	const value = usePlayerDiagnostics();

	return { isOpen: value.isOpen, toggle: value.toggle, close: value.close };
}

export function usePlayerDiagnosticsData() {
	const value = usePlayerDiagnostics();

	return {
		diagnostics: value.diagnostics,
		isPending: value.isPending,
		isError: value.isError,
		session: value.session,
	};
}

// ---------------------------------------------------------------------------
// Info: identity of what's playing. Changes only on media-file navigation.
// ---------------------------------------------------------------------------

interface PlayerInfoValue {
	mediaFileId: string;
	metadataId: string;
	/** Container chapters loaded in the background; absent until they arrive or when the file has none. */
	chapters?: MediaFileChapter[];
	profileId?: string;
	/** The server's queue position for this session, when it carries one. */
	queue: SessionQueueResponse["queue"] | undefined;
	episodeId?: string | null;
	sessionId: string;
	title: string;
	duration: number;
	playbackConfigKey: string;
	playlistRevision: number;
	mode: SessionQueueResponse["mode"];
}

const PlayerInfoContext = createPlayerContext<PlayerInfoValue>("usePlayerInfo");

export function usePlayerInfo(): PlayerInfoValue {
	return useRequiredPlayerContext(PlayerInfoContext, "usePlayerInfo");
}

// ---------------------------------------------------------------------------
// Settings: audio/quality settings.
// ---------------------------------------------------------------------------

interface PlayerSettingsValue extends PlaybackSettings, PlaybackSettingsActions {
	audioStreams: Array<MediaFileWithRelation["audioStreams"][number]>;
	selectedAudioStream: MediaFileWithRelation["audioStreams"][number] | undefined;
}

const PlayerSettingsContext = createPlayerContext<PlayerSettingsValue>("usePlayerSettings");

export function usePlayerSettings(): PlayerSettingsValue {
	return useRequiredPlayerContext(PlayerSettingsContext, "usePlayerSettings");
}

// ---------------------------------------------------------------------------
// Next Episode
// ---------------------------------------------------------------------------

interface PlayerNextEpisodeValue {
	currentEpisode: CurrentEpisodeInfo | null;
	nextEpisode: SmartPlaySuggestion | null;
	playNextEpisode: () => void;
	isNextEpisodeDismissed: boolean;
	setIsNextEpisodeDismissed: (dismissed: boolean) => void;
	autoplay: boolean;
}

const PlayerNextEpisodeContext = createPlayerContext<PlayerNextEpisodeValue>("usePlayerNextEpisode");

export function usePlayerNextEpisode(): PlayerNextEpisodeValue {
	return useRequiredPlayerContext(PlayerNextEpisodeContext, "usePlayerNextEpisode");
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------

interface PlayerMarkersValue {
	markers: MediaMarker[];
	activeMarker: MediaMarker | null;
	skipActiveMarker: () => void;
	/** Restarts the recap from its start without auto-skipping it this time. */
	replayRecap: () => void;
}

const PlayerMarkersContext = createPlayerContext<PlayerMarkersValue>("usePlayerMarkers");

export function usePlayerMarkers(): PlayerMarkersValue {
	return useRequiredPlayerContext(PlayerMarkersContext, "usePlayerMarkers");
}

// ---------------------------------------------------------------------------
// Episodes: seasons + playback progress — used by episodes drawer.
// ---------------------------------------------------------------------------

interface PlayerEpisodesValue {
	seasons: Array<{ id: string; seasonNumber: number }>;
}

const PlayerEpisodesContext = createPlayerContext<PlayerEpisodesValue>("usePlayerEpisodes");

export function usePlayerEpisodes(): PlayerEpisodesValue {
	return useRequiredPlayerContext(PlayerEpisodesContext, "usePlayerEpisodes");
}

// ---------------------------------------------------------------------------
// Cast: Chromecast session for the chrome button and the casting overlay.
// Changes only on connect/disconnect, so it does not touch the playhead slices.
// ---------------------------------------------------------------------------

export type PlayerCastPhase = "idle" | "starting" | "casting";

export interface PlayerCastValue {
	/** The button is shown: the sender is ready and a device is reachable. */
	isAvailable: boolean;
	phase: PlayerCastPhase;
	deviceName: string | null;
	requestCast: () => void;
	stopCasting: () => void;
	togglePlayback: () => void;
	seekRemote: (absoluteTime: number) => void;
}

const PlayerCastContext = createPlayerContext<PlayerCastValue>("usePlayerCast");

export function usePlayerCast(): PlayerCastValue {
	return useRequiredPlayerContext(PlayerCastContext, "usePlayerCast");
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------

export type PendingChange = "quality" | "audio";

export function PlayerProvider({
	mediaFileId,
	mediaFile,
	session,
	resumePositionSeconds,
	onSessionExpired,
	settings,
	settingsActions,
	pendingChange,
	title,
	profileId,
	profilePreferences,
	children,
}: {
	mediaFileId: string;
	mediaFile: PlayerMediaFile;
	session: SessionQueueResponse;
	resumePositionSeconds?: number;
	onSessionExpired: () => Promise<void>;
	settings: PlaybackSettings;
	settingsActions: PlaybackSettingsActions;
	pendingChange: PendingChange | null;
	title: string;
	profileId: string | undefined;
	profilePreferences:
		| Partial<
				Pick<
					ProfilePreferences,
					| "autoplay"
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
	children: ReactNode;
}) {
	const playbackConfigKey = `${session.sessionId}:${session.operationId}`;
	// One store per mounted player — lives for the whole PlayerProvider lifetime
	// (PlayerPage remounts it on media-file navigation).
	const [timeStore] = useState(() => createPlayerTimeStore(mediaFile.duration ?? 0));
	// Audio delay is session-scoped; a different source starts with zero delay.
	useEffect(() => {
		resetAudioDelayForMedia(mediaFileId);
	}, [mediaFileId]);
	// The <video> ref and the volume slice are owned HERE, not by the controller:
	// the provider publishes them through PlayerVolumeContext, whose memoized
	// value only changes when volume/mute/rate actually change.
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const volumeState: PlayerVolumeState = usePlayerVolumeState(videoRef);
	const controller = usePlayerController({
		mediaFileId,
		mediaFile,
		session,
		sessionId: session.sessionId,
		resumePositionSeconds,
		playbackConfigKey,
		onSessionExpired,
		settings,
		profileId,
		profilePreferences,
		timeStore,
		videoRef,
		volumeState,
	});

	const { capabilities } = useMePermissions();
	const cast = usePlayerCastController({
		enabled: isCastEnabled(capabilities.cast, window.isSecureContext),
		sessionId: session.sessionId,
		title,
		videoRef,
		actions: controller.actions,
		timeStore,
	});

	const audioStreams = useMemo(() => toSorted(mediaFile.audioStreams, (left, right) => left.index - right.index), [mediaFile.audioStreams]);

	const { volume, isMuted, playbackRate } = volumeState;
	const volumeValue: PlayerVolumeValue = useMemo(() => ({ volume, isMuted, playbackRate }), [volume, isMuted, playbackRate]);
	const statusValue: PlayerStatusValue = useMemo(() => ({ ...controller.status, pendingChange }), [controller.status, pendingChange]);

	const progressRangesValue: PlayerProgressRangesValue = useMemo(
		() => ({
			transcodedRanges: controller.transcodedRanges,
			transcodeProgressPercent: controller.transcodeProgressPercent,
			bufferedRanges: controller.bufferedRanges,
		}),
		[controller.transcodedRanges, controller.transcodeProgressPercent, controller.bufferedRanges],
	);

	const diagnosticsValue: PlayerDiagnosticsValue = useMemo(
		() => ({ ...controller.diagnosticsToggle, ...controller.diagnosticsData, session }),
		[controller.diagnosticsData, controller.diagnosticsToggle, session],
	);

	const infoValue: PlayerInfoValue = useMemo(
		() => ({
			mediaFileId,
			metadataId: mediaFile.metadataId,
			chapters: controller.chapters,
			profileId,
			queue: session.queue,
			episodeId: mediaFile.episodeId ?? null,
			sessionId: session.sessionId,
			title,
			duration: mediaFile.duration ?? 0,
			playbackConfigKey,
			playlistRevision: controller.playlistRevision,
			mode: session.mode,
		}),
		[
			mediaFileId,
			mediaFile.metadataId,
			controller.chapters,
			profileId,
			mediaFile.episodeId,
			session.sessionId,
			session.mode,
			session.queue,
			title,
			mediaFile.duration,
			playbackConfigKey,
			controller.playlistRevision,
		],
	);

	const settingsValue: PlayerSettingsValue = useMemo(() => {
		const activeAudioStreamIndex = settings.audioStreamIndex ?? session.audioStreamIndex ?? audioStreams[0]?.index;
		const selectedAudioStream = audioStreams.find((stream) => stream.index === activeAudioStreamIndex) ?? audioStreams[0];

		return {
			maxBitrate: settings.maxBitrate,
			audioStreamIndex: settings.audioStreamIndex,
			onQualityChange: settingsActions.onQualityChange,
			onAudioStreamChange: settingsActions.onAudioStreamChange,
			audioStreams,
			selectedAudioStream,
		};
	}, [
		audioStreams,
		session.audioStreamIndex,
		settings.audioStreamIndex,
		settings.maxBitrate,
		settingsActions.onAudioStreamChange,
		settingsActions.onQualityChange,
	]);

	const episodesValue: PlayerEpisodesValue = useMemo(() => ({ seasons: controller.seasons }), [controller.seasons]);

	return (
		<PlayerInfoContext.Provider value={infoValue}>
			<PlayerSettingsContext.Provider value={settingsValue}>
				<PlayerActionsContext.Provider value={controller.actions}>
					<PlayerStatusContext.Provider value={statusValue}>
						<PlayerPausedContext.Provider value={statusValue.isPaused}>
							<PlayerVolumeContext.Provider value={volumeValue}>
								<PlayerProgressRangesContext.Provider value={progressRangesValue}>
									<PlayerTimeStoreContext.Provider value={timeStore}>
										<PlayerSubtitlesContext.Provider value={controller.subtitles}>
											<PlayerNextEpisodeContext.Provider value={controller.nextEpisode}>
												<PlayerMarkersContext.Provider value={controller.markers}>
													<PlayerEpisodesContext.Provider value={episodesValue}>
														<PlayerDiagnosticsContext.Provider value={diagnosticsValue}>
															<PlayerCastContext.Provider value={cast}>{children}</PlayerCastContext.Provider>
														</PlayerDiagnosticsContext.Provider>
													</PlayerEpisodesContext.Provider>
												</PlayerMarkersContext.Provider>
											</PlayerNextEpisodeContext.Provider>
										</PlayerSubtitlesContext.Provider>
									</PlayerTimeStoreContext.Provider>
								</PlayerProgressRangesContext.Provider>
							</PlayerVolumeContext.Provider>
						</PlayerPausedContext.Provider>
					</PlayerStatusContext.Provider>
				</PlayerActionsContext.Provider>
			</PlayerSettingsContext.Provider>
		</PlayerInfoContext.Provider>
	);
}
