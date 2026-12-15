import type { PlaybackProgressItem } from "@reelvault/sdk";
import type { SessionQueueResponse } from "@reelvault/sdk/common";
import { useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { getPlaybackPlaylistUrl } from "@/client/hooks/use-playback-session";
import { PortalContainerProvider } from "@/components/portal-container";
import { usePlayerBridgeState } from "@/plugin-host/player-bridge-state";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";
import { PlayerCastOverlay } from "./components/player-cast-overlay";
import { PlayerChrome } from "./components/player-chrome";
import {
	useControlsVisibility,
	useForceHideControls,
	useHlsMediaInitialization,
	useHlsModuleLoader,
	useNativeVideoEvents,
	usePortalContainer,
	useSurfaceGestures,
} from "./hooks/use-app-player-sections.hook";
import { useAudioDelayApplication } from "./hooks/use-audio-delay.hook";
import { useCaptionTrack } from "./hooks/use-caption-track";
import { usePlayerCommandBridge } from "./hooks/use-player-command-bridge";
import { useAspectMode, useAudioDelay, useSeekStep, useTvSeekMode } from "./hooks/use-player-local-preferences";
import { usePlayerShortcuts } from "./hooks/use-player-shortcuts";
import type { PendingChange } from "./player-context";
import {
	PlayerProvider,
	usePlayerActions,
	usePlayerCast,
	usePlayerDiagnosticsToggle,
	usePlayerInfo,
	usePlayerNextEpisode,
	usePlayerSettings,
	usePlayerStatus,
	usePlayerSubtitles,
	usePlayerVolume,
} from "./player-context";
import { createHlsRecoveryState, type HlsRecoveryState } from "./utils/hls-recovery-policy";
import type { PlaybackSettings, PlaybackSettingsActions, PlayerMediaFile } from "./utils/player.types";
import { aspectModeClass } from "./utils/player-aspect";
import { parseFrameRate } from "./utils/player-fps";
import { getShortcutsDisabledCookie, setShortcutsDisabledCookie } from "./utils/shortcuts-cookie";

export function AppPlayer({
	mediaFileId,
	mediaFile,
	progress,
	session,
	resumePositionSeconds,
	onSessionExpired,
	settings,
	settingsActions,
	pendingChange,
	title,
	profileId,
	profilePreferences,
}: {
	mediaFileId: string;
	mediaFile: PlayerMediaFile;
	progress: PlaybackProgressItem | null;
	session: SessionQueueResponse;
	resumePositionSeconds?: number;
	onSessionExpired: () => Promise<void>;
	settings: PlaybackSettings;
	settingsActions: PlaybackSettingsActions;
	pendingChange: PendingChange | null;
	title: string;
	profileId: string | undefined;
	profilePreferences:
		| {
				autoplay?: boolean;
				resumeRewindSeconds?: number;
				autoSkipIntro?: boolean;
				autoSkipCredits?: boolean;
				autoSkipRecap?: boolean;
				subtitleSize?: "small" | "normal" | "large" | "extra-large";
				subtitlePosition?: "bottom" | "top" | "middle";
				subtitleColor?: "white" | "yellow" | "cyan" | "green";
				subtitleBackground?: "none" | "semi" | "solid";
				subtitleLanguage?: string | null;
				subtitleFallbackLanguages?: string | null;
		  }
		| undefined;
}) {
	const mediaFps = parseFrameRate(mediaFile.videoStreams[0]?.frameRate);

	return (
		<PlayerProvider
			mediaFileId={mediaFileId}
			mediaFile={mediaFile}
			progress={progress}
			session={session}
			resumePositionSeconds={resumePositionSeconds}
			onSessionExpired={onSessionExpired}
			settings={settings}
			settingsActions={settingsActions}
			pendingChange={pendingChange}
			title={title}
			profileId={profileId}
			profilePreferences={profilePreferences}
		>
			<AppPlayerSurface mediaFps={mediaFps} />
		</PlayerProvider>
	);
}

// ---------------------------------------------------------------------------
// AppPlayerSurface — mounts the native <video>, initialises hls.js, wires
// all DOM events to the controller, and renders the UI chrome on top.
// ---------------------------------------------------------------------------

/** Plugin overlay: a leaf subscriber so ticks never re-render the player shell. */
function PlayerOverlayPlugins() {
	const player = usePlayerBridgeState();

	return <PluginSlotHost name="player-overlay" playerContext={player} />;
}

function AppPlayerSurface({ mediaFps }: { mediaFps?: number }) {
	const info = usePlayerInfo();
	const seekStep = useSeekStep();
	const tvSeekMode = useTvSeekMode();
	const aspectMode = useAspectMode();
	const actions = usePlayerActions();
	const actionsRef = useRef(actions);
	const audioDelay = useAudioDelay();
	useAudioDelayApplication(actions.videoRef, audioDelay);
	const subtitles = usePlayerSubtitles();
	const captionTrackRef = useRef<HTMLTrackElement | null>(null);
	useCaptionTrack(captionTrackRef, subtitles.subtitleContent);
	const nextEpisode = usePlayerNextEpisode();
	const status = usePlayerStatus();
	const volumeState = usePlayerVolume();
	const diagnosticsToggle = usePlayerDiagnosticsToggle();
	const cast = usePlayerCast();
	// The episodes trigger lives in the chrome shell, which has no route context of
	// its own in tests; the surface (always under the router) resolves the target here.
	const playerSearch = useSearch({ from: "/player/$id" });
	const isCollectionMode = Boolean(playerSearch.collection);
	const episodesTrigger = info.episodeId != null || (isCollectionMode && Boolean(playerSearch.collectionId)) ? { isCollectionMode } : null;

	const [shortcutsOpen, setShortcutsOpen] = useState(false);
	const [shortcutsDisabled, setShortcutsDisabled] = useState(getShortcutsDisabledCookie);
	const hlsModule = useHlsModuleLoader(actionsRef);

	const handleToggleShortcutsDisabled = (disabled: boolean) => {
		setShortcutsDisabled(disabled);
		setShortcutsDisabledCookie(disabled);
	};

	const playerSettings = usePlayerSettings();

	const infoRef = useRef(info);
	const playerSettingsRef = useRef(playerSettings);
	const statusRef = useRef({ ...status, ...volumeState });
	useEffect(() => {
		actionsRef.current = actions;
		infoRef.current = info;
		playerSettingsRef.current = playerSettings;
		statusRef.current = { ...status, ...volumeState };
	});

	// Commit-phase callback ref: the shared <video> ref lives in the provider
	// (via context), and reading it during render is not allowed — so the node
	// is written through the stable actionsRef instead.
	const setVideoNode = (node: HTMLVideoElement | null) => {
		actionsRef.current.videoRef.current = node;
	};
	const [portalContainer, setPortalContainer] = usePortalContainer();

	const playlistUrl = getPlaybackPlaylistUrl(info.sessionId, `${info.playbackConfigKey}:${info.playlistRevision}`);

	const hlsRecoveryStateRef = useRef<HlsRecoveryState>(createHlsRecoveryState());
	const wasPlayingBeforeReloadRef = useRef(false);

	useHlsMediaInitialization({
		hlsModule,
		playlistUrl,
		sessionId: info.sessionId,
		actionsRef,
		playerSettingsRef,
		hlsRecoveryStateRef,
		wasPlayingBeforeReloadRef,
	});

	useNativeVideoEvents({ actionsRef, statusRef, hlsRecoveryStateRef, wasPlayingBeforeReloadRef });

	const { forceHide, effectiveControlsVisible, showControls, hideControls, keepControlsVisible, handleSurfaceMouseMove } =
		useControlsVisibility(status.isPaused, shortcutsOpen, diagnosticsToggle.isOpen);

	// -------------------------------------------------------------------------
	// Shortcuts and command bridge — unchanged wiring, unchanged effect order.
	// -------------------------------------------------------------------------

	usePlayerCommandBridge(
		{ videoRef: actions.videoRef, userPlayIntentRef: actions.userPlayIntentRef },
		{
			subtitles: subtitles.subtitles,
			selectedSubtitleId: subtitles.selectedSubtitleId,
			setSelectedSubtitleId: subtitles.setSelectedSubtitleId,
		},
		!shortcutsDisabled,
	);

	usePlayerShortcuts({
		actions,
		revealControls: showControls,
		duration: info.duration,
		volume: volumeState.volume,
		isMuted: volumeState.isMuted,
		subtitles: subtitles.subtitles,
		selectedSubtitleId: subtitles.selectedSubtitleId,
		setSelectedSubtitleId: subtitles.setSelectedSubtitleId,
		subtitleOffset: subtitles.subtitleOffset,
		adjustSubtitleOffset: subtitles.adjustSubtitleOffset,
		setSubtitleOffset: subtitles.setSubtitleOffset,
		seekStep,
		tvSeekMode,
		chapters: info.chapters ?? [],
		mediaFps,
		toggleDiagnostics: diagnosticsToggle.toggle,
		hasNextEpisode: Boolean(nextEpisode.nextEpisode),
		playNextEpisode: nextEpisode.playNextEpisode,
		onOpenShortcuts: () => setShortcutsOpen(true),
		onUserActivity: () => showControls(),
		// While casting, keys would move the local video, which the TV does not follow.
		isDisabled: shortcutsDisabled || cast.phase !== "idle",
	});

	// Media Session API — see PlayerMediaSessionBridge below. It subscribes to
	// the playhead directly so this component does not re-render per tick.
	useForceHideControls(forceHide);

	const { surface, touchGestures } = useSurfaceGestures({
		actionsRef,
		volume: volumeState.volume,
		effectiveControlsVisible,
		showControls,
		hideControls,
	});

	return (
		<PortalContainerProvider container={portalContainer}>
			<div
				ref={setPortalContainer}
				className={cn(
					"group/player bg-background relative h-screen w-full overflow-hidden select-none",
					!effectiveControlsVisible && "cursor-none",
				)}
				onMouseMove={handleSurfaceMouseMove}
				onMouseLeave={hideControls}
			>
				<video
					ref={setVideoNode}
					className={cn("absolute inset-0 size-full", aspectModeClass(aspectMode))}
					playsInline
					crossOrigin="anonymous"
					onClick={surface.onClick}
					onDoubleClick={surface.onDoubleClick}
					onPointerDown={touchGestures.onPointerDown}
					onPointerMove={touchGestures.onPointerMove}
					onPointerUp={surface.onPointerUp}
					onPointerCancel={touchGestures.onPointerCancel}
				>
					<track ref={captionTrackRef} kind="captions" srcLang={subtitles.selectedSubtitle?.language} />
				</video>

				{/* Player-only slot: mounted in the shell, so it can never leak onto other routes. */}
				<PlayerOverlayPlugins />

				<PlayerChrome
					diagnosticsOpen={diagnosticsToggle.isOpen}
					controlsVisible={effectiveControlsVisible}
					surface={surface}
					touchGestures={touchGestures}
					keepControlsVisible={keepControlsVisible}
					shortcutsOpen={shortcutsOpen}
					onShortcutsOpenChange={setShortcutsOpen}
					shortcutsDisabled={shortcutsDisabled}
					onShortcutsDisabledChange={handleToggleShortcutsDisabled}
					episodesTrigger={episodesTrigger}
				/>

				{cast.phase !== "idle" && <PlayerCastOverlay />}
			</div>
		</PortalContainerProvider>
	);
}
