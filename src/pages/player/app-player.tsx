import type { ProfilePreferences } from "@reelvault/sdk";
import type { SessionQueueResponse } from "@reelvault/sdk/common";
import { useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { lazy, type RefObject, Suspense, useEffect, useRef, useState } from "react";

import { getPlaybackPlaylistUrl } from "@/client/hooks/use-playback-session";
import { PortalContainerProvider } from "@/components/portal-container";
import { m } from "@/paraglide/messages";
import { usePlayerBridgeState } from "@/plugin-host/player-bridge-state";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";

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
	usePlayerPaused,
	usePlayerSettings,
	usePlayerSubtitles,
	usePlayerVolume,
} from "./player-context";
import { createHlsRecoveryState } from "./utils/hls-recovery-policy";
import { aspectModeClass } from "./utils/player-aspect";
import { parseFrameRate } from "./utils/player-fps";
import type { PlaybackSettings, PlaybackSettingsActions, PlayerMediaFile } from "./utils/player.types";
import { getShortcutsDisabledCookie, setShortcutsDisabledCookie } from "./utils/shortcuts-cookie";

export function AppPlayer({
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
	const mediaFps = parseFrameRate(mediaFile.videoStreams[0]?.frameRate);

	return (
		<PlayerProvider
			mediaFileId={mediaFileId}
			mediaFile={mediaFile}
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

/** Page-caption track attributes for assistive tech: isolated so subtitle changes never re-render the shell. */
function PlayerCaptionTrack({ trackRef }: { trackRef: RefObject<HTMLTrackElement | null> }) {
	const subtitles = usePlayerSubtitles();
	useCaptionTrack(trackRef, subtitles.subtitleContent);
	useEffect(() => {
		const track = trackRef.current;
		if (!track) return;

		const language = subtitles.selectedSubtitle?.language;
		track.label = subtitles.selectedSubtitle?.label ?? language ?? m.player_subtitles_word();
		if (language) track.srclang = language;
		else track.removeAttribute("srclang");
	}, [subtitles.selectedSubtitle, trackRef]);

	return null;
}

/** Applies the audio-delay graph in a headless leaf so delay changes do not re-render the shell. */
function PlayerAudioDelayBridge() {
	const actions = usePlayerActions();
	const audioDelay = useAudioDelay();
	useAudioDelayApplication(actions.videoRef, audioDelay);

	return null;
}

/** Keyboard shortcuts and the command palette bridge in a headless leaf: they follow live context, the shell does not. */
function PlayerInputBridge({
	mediaFps,
	shortcutsDisabled,
	revealControls,
	onOpenShortcuts,
}: {
	mediaFps?: number;
	shortcutsDisabled: boolean;
	revealControls: () => void;
	onOpenShortcuts: () => void;
}) {
	const info = usePlayerInfo();
	const actions = usePlayerActions();
	const subtitles = usePlayerSubtitles();
	const nextEpisode = usePlayerNextEpisode();
	const diagnosticsToggle = usePlayerDiagnosticsToggle();
	const cast = usePlayerCast();
	const volumeState = usePlayerVolume();
	const seekStep = useSeekStep();
	const tvSeekMode = useTvSeekMode();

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
		revealControls,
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
		onOpenShortcuts,
		onUserActivity: revealControls,
		// While casting, keys would move the local video, which the TV does not follow.
		isDisabled: shortcutsDisabled || cast.phase !== "idle",
	});

	return null;
}

const LazyPlayerCastOverlay = lazy(async () => {
	const mod = await import("./components/player-cast-overlay");

	return { default: mod.PlayerCastOverlay };
});

/** Casting overlay gate in a leaf: cast phase changes never re-render the shell. */
function PlayerCastOverlaySlot() {
	const cast = usePlayerCast();
	if (cast.phase === "idle") return null;

	return (
		<Suspense fallback={null}>
			<LazyPlayerCastOverlay />
		</Suspense>
	);
}

function AppPlayerSurface({ mediaFps }: { mediaFps?: number }) {
	const info = usePlayerInfo();
	const aspectMode = useAspectMode();
	const actions = usePlayerActions();
	const actionsRef = useRef(actions);
	const paused = usePlayerPaused();
	const diagnosticsToggle = usePlayerDiagnosticsToggle();
	// The episodes trigger lives in the chrome shell, which has no route context of
	// its own in tests; the surface (always under the router) resolves the target here.
	const playerSearch = useSearch({ from: "/player/$id" });
	const isCollectionMode = Boolean(playerSearch.collection);
	const episodesTrigger = info.episodeId != null || (isCollectionMode && Boolean(playerSearch.collectionId)) ? { isCollectionMode } : null;

	const [shortcutsOpen, setShortcutsOpen] = useState(false);
	const [shortcutsDisabled, setShortcutsDisabled] = useState(getShortcutsDisabledCookie);
	const captionTrackRef = useRef<HTMLTrackElement | null>(null);
	const hlsModule = useHlsModuleLoader(actionsRef);

	const handleToggleShortcutsDisabled = (disabled: boolean) => {
		setShortcutsDisabled(disabled);
		setShortcutsDisabledCookie(disabled);
	};

	const playerSettings = usePlayerSettings();

	const infoRef = useRef(info);
	const playerSettingsRef = useRef(playerSettings);
	useEffect(() => {
		actionsRef.current = actions;
		infoRef.current = info;
		playerSettingsRef.current = playerSettings;
	});

	// Commit-phase callback ref: the shared <video> ref lives in the provider
	// (via context), and reading it during render is not allowed — so the node
	// is written through the stable actionsRef instead.
	const setVideoNode = (node: HTMLVideoElement | null) => {
		actionsRef.current.videoRef.current = node;
	};
	const [portalContainer, setPortalContainer] = usePortalContainer();

	const playlistUrl = getPlaybackPlaylistUrl(info.sessionId, `${info.playbackConfigKey}:${info.playlistRevision}`);

	// Created once per player instance: `useState`'s initializer runs only on
	// mount, and the mutable recovery object is shared through a ref.
	const [hlsRecoveryState] = useState(createHlsRecoveryState);
	const hlsRecoveryStateRef = useRef(hlsRecoveryState);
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

	useNativeVideoEvents({ actionsRef, hlsRecoveryStateRef, wasPlayingBeforeReloadRef });

	const { forceHide, effectiveControlsVisible, showControls, hideControls, keepControlsVisible, handleSurfaceMouseMove } =
		useControlsVisibility(paused, shortcutsOpen, diagnosticsToggle.isOpen);

	// -------------------------------------------------------------------------
	// Shortcuts and command bridge live in PlayerInputBridge (headless leaf).
	// -------------------------------------------------------------------------
	useForceHideControls(forceHide);

	const { surface, touchGestures } = useSurfaceGestures({
		actionsRef,
		effectiveControlsVisible,
		showControls,
		hideControls,
	});

	return (
		<PortalContainerProvider container={portalContainer}>
			<main
				id="main-content"
				tabIndex={-1}
				ref={setPortalContainer}
				className={cn(
					"group/player bg-background relative h-dvh w-full overflow-hidden select-none",
					!effectiveControlsVisible && "cursor-none",
				)}
				onMouseMove={handleSurfaceMouseMove}
				onMouseLeave={hideControls}
			>
				<video
					ref={setVideoNode}
					aria-label={m.player_video_player_label({ title: info.title })}
					className={cn("absolute inset-0 size-full", aspectModeClass(aspectMode))}
					playsInline
					crossOrigin="use-credentials"
					onClick={surface.onClick}
					onDoubleClick={surface.onDoubleClick}
					onPointerDown={touchGestures.onPointerDown}
					onPointerMove={touchGestures.onPointerMove}
					onPointerUp={surface.onPointerUp}
					onPointerCancel={touchGestures.onPointerCancel}
				>
					<track ref={captionTrackRef} kind="captions" />
				</video>

				<PlayerCaptionTrack trackRef={captionTrackRef} />
				<PlayerAudioDelayBridge />
				<PlayerInputBridge
					mediaFps={mediaFps}
					shortcutsDisabled={shortcutsDisabled}
					revealControls={showControls}
					onOpenShortcuts={() => setShortcutsOpen(true)}
				/>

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

				<PlayerCastOverlaySlot />
			</main>
		</PortalContainerProvider>
	);
}
