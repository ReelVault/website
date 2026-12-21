import { cn } from "cn";
import { Layers, ListVideo, Moon, Settings, SquareStack, Subtitles } from "lucide-react";
import {
	type FocusEvent as ReactFocusEvent,
	lazy,
	type PointerEvent as ReactPointerEvent,
	type ReactNode,
	type RefObject,
	Suspense,
	useEffect,
	useRef,
	useState,
} from "react";

import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { setPlayerBridgeState, usePlayerBridgeState } from "@/plugin-host/player-bridge-state";
import { PluginSlotHost } from "@/plugin-host/slot-host.lazy";

import { usePlayerMediaSession } from "../hooks/use-player-media-session";
import type { usePlayerTouchGestures } from "../hooks/use-player-touch-gestures";
import {
	usePlayerActions,
	usePlayerInfo,
	usePlayerNextEpisode,
	usePlayerProgressRanges,
	usePlayerStatus,
	usePlayerTime,
	usePlayerVolume,
} from "../player-context";
import { useSleepTimer } from "../utils/player-sleep-timer";
import { togglePlayPause } from "../utils/player-utils";
import { PlayerAnnouncer } from "./player-announcer";
import { PlayerControlButton } from "./player-control-button";
import { PlayerFeedbackHud } from "./player-feedback-hud";
import { PlayerFooter } from "./player-footer";
import { PlayerHeader } from "./player-header";
import { PlayerMarkerButton } from "./player-marker-button";
import { PlayerNextEpisodeOverlay } from "./player-next-episode-overlay";
import { PlayerSleepTimerController } from "./player-sleep-timer";
import { PlayerErrorOverlay, PlayerLoadingOverlay } from "./player-state-overlays";
import { PlayerSubtitleOverlay } from "./player-subtitle-overlay";

// Interaction-only player surfaces — lazy so their code (dialogs, drawers,
// menus, ~2k lines + their dep trees) never lands in the critical playback
// path. The footer dialogs below are split: an eager shell (trigger only,
// further down this file) renders instantly, and the lazy content mounts on
// first open and stays mounted. Diagnostics/shortcuts are fully gated on
// their open state (same pattern as metadata-card-dialogs).
const PlayerChaptersDrawer = lazy(async () => ({ default: (await import("./player-chapters-drawer")).PlayerChaptersDrawer }));
const PlayerAudioSubtitlesDialog = lazy(async () => ({
	default: (await import("./player-audio-subtitles-dialog")).PlayerAudioSubtitlesDialog,
}));
const PlayerDiagnostics = lazy(async () => ({ default: (await import("./player-diagnostics")).PlayerDiagnostics }));
const PlayerEpisodesDrawer = lazy(async () => ({ default: (await import("./player-episodes-drawer")).PlayerEpisodesDrawer }));
const PlayerSettingsMenu = lazy(async () => ({ default: (await import("./player-settings-menu")).PlayerSettingsMenu }));
const PlayerSleepTimerMenu = lazy(async () => ({ default: (await import("./player-sleep-timer-menu")).PlayerSleepTimerMenu }));
const PlayerShortcutsDialog = lazy(async () => ({ default: (await import("./player-shortcuts-dialog")).PlayerShortcutsDialog }));
const PlayerEqualizerDrawer = lazy(async () => ({ default: (await import("./player-equalizer-drawer")).PlayerEqualizerDrawer }));

// Chunk warmers for the trigger shells below. Module-level so no dynamic
// import expression appears inside a component (the compiler cannot lower it).
const preloadChaptersDrawer = () => import("./player-chapters-drawer");
const preloadEpisodesDrawer = () => import("./player-episodes-drawer");
const preloadAudioSubtitlesDialog = () => import("./player-audio-subtitles-dialog");
const preloadSleepTimerMenu = () => import("./player-sleep-timer-menu");
const preloadSettingsMenu = () => import("./player-settings-menu");

export interface PlayerChromeProps {
	diagnosticsOpen: boolean;
	controlsVisible: boolean;
	surface: {
		onClick: () => void;
		onDoubleClick: () => void;
		onPointerUp: (event: ReactPointerEvent) => void;
	};
	touchGestures: ReturnType<typeof usePlayerTouchGestures>;
	keepControlsVisible: () => void;
	shortcutsOpen: boolean;
	onShortcutsOpenChange: (open: boolean) => void;
	shortcutsDisabled: boolean;
	onShortcutsDisabledChange: (disabled: boolean) => void;
	/** Episodes drawer target facts, computed by the surface (which owns the route search). Null/absent hides the trigger. */
	episodesTrigger?: { isCollectionMode: boolean } | null;
}

// ---------------------------------------------------------------------------
// Chrome composition — overlays + controls rendered above the video surface.
// Pure wiring: every handler and state piece stays owned by AppPlayerSurface.
// ---------------------------------------------------------------------------

export function PlayerChrome({
	diagnosticsOpen,
	controlsVisible,
	surface,
	touchGestures,
	keepControlsVisible,
	shortcutsOpen,
	onShortcutsOpenChange,
	shortcutsDisabled,
	onShortcutsDisabledChange,
	episodesTrigger,
}: PlayerChromeProps) {
	const [equalizerOpen, setEqualizerOpen] = useState(false);
	// The settings button both opens the settings dialog and (through its menu)
	// the equalizer drawer, so closing the drawer returns focus to it.
	const settingsTriggerRef = useRef<HTMLButtonElement | null>(null);
	const [focusWithin, setFocusWithin] = useState(false);
	// A focused control keeps the whole chrome on screen: blurring it on auto-hide
	// would lose the keyboard position (and leave arrow keys moving among hidden buttons).
	const chromeVisible = controlsVisible || focusWithin;
	const handleFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
		// Only keyboard focus pins the chrome. A mouse click leaves focus on the button,
		// which would otherwise keep the overlay on screen until the window loses focus
		// (and re-render the player surface on every click).
		if (event.target.matches(":focus-visible")) {
			keepControlsVisible();
			setFocusWithin(true);
		}
	};
	const handleBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
		if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
	};

	return (
		<>
			{/* Headless subscribers — media session, plugin bridge; render null */}
			<PlayerMediaSessionBridge />
			<PlayerBridgeSync />
			<PlayerSleepTimerController />

			<PlayerLoadingOverlay />
			<PlayerErrorOverlay />
			<PlayerNextEpisodeOverlay />
			{diagnosticsOpen && (
				<Suspense fallback={null}>
					<PlayerDiagnostics />
				</Suspense>
			)}
			<PlayerMarkerButton />
			<PlayerSubtitleOverlay controlsVisible={chromeVisible} />
			<PlayerFeedbackHud />
			<PlayerAnnouncer />

			{/* Controls chrome — pointer-events-none on container so clicks outside header/footer pass through to playback surface */}
			<div
				data-player-chrome
				className={cn(
					"from-background/80 to-background/60 pointer-events-none absolute inset-0 z-20 flex flex-col justify-between bg-linear-to-t via-transparent px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-opacity duration-300 sm:px-6 sm:pt-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))] lg:px-12 lg:pt-6 lg:pb-[max(1.5rem,env(safe-area-inset-bottom))]",
					{
						"opacity-100": chromeVisible,
						"opacity-0": !chromeVisible,
					},
				)}
				onMouseEnter={keepControlsVisible}
				onFocus={handleFocus}
				onBlur={handleBlur}
			>
				<div className={chromeVisible ? "pointer-events-auto" : "pointer-events-none"}>
					<PlayerHeader />
				</div>

				{/* Middle area between header and footer — click toggles play/pause, double-click toggles fullscreen */}
				<button
					type="button"
					tabIndex={-1}
					aria-label={m.player_toggle_playback()}
					className={cn("flex-1 cursor-pointer appearance-none border-none bg-transparent p-0 text-left outline-none", {
						"pointer-events-auto": chromeVisible,
						"pointer-events-none": !chromeVisible,
					})}
					onClick={surface.onClick}
					onDoubleClick={surface.onDoubleClick}
					onPointerDown={touchGestures.onPointerDown}
					onPointerMove={touchGestures.onPointerMove}
					onPointerUp={surface.onPointerUp}
					onPointerCancel={touchGestures.onPointerCancel}
				/>

				<div className={chromeVisible ? "pointer-events-auto" : "pointer-events-none"}>
					<PlayerFooter>
						<PlayerFooterPlugins />
						<PlayerChaptersTrigger />
						<PlayerEpisodesTrigger episodesTrigger={episodesTrigger} />
						<PlayerAudioSubtitlesTrigger />
						<PlayerSleepTimerTrigger />
						<PlayerSettingsTrigger
							triggerRef={settingsTriggerRef}
							onOpenShortcuts={() => onShortcutsOpenChange(true)}
							onOpenEqualizer={() => setEqualizerOpen(true)}
							shortcutsDisabled={shortcutsDisabled}
							onShortcutsDisabledChange={onShortcutsDisabledChange}
						/>
					</PlayerFooter>
				</div>
			</div>

			<Suspense fallback={null}>
				<PlayerEqualizerDrawer open={equalizerOpen} onOpenChange={setEqualizerOpen} finalFocusRef={settingsTriggerRef} />
			</Suspense>

			{shortcutsOpen && (
				<Suspense fallback={null}>
					<PlayerShortcutsDialog
						open={shortcutsOpen}
						onOpenChange={onShortcutsOpenChange}
						shortcutsDisabled={shortcutsDisabled}
						onShortcutsDisabledChange={onShortcutsDisabledChange}
					/>
				</Suspense>
			)}
		</>
	);
}

// ---------------------------------------------------------------------------
// Headless bridge — the only place (besides the per-tick leaves) that follows
// the playhead. Keeps AppPlayerSurface free of fast-changing context values so
// the player chrome does not re-render on every timeupdate.
// ---------------------------------------------------------------------------

function PlayerMediaSessionBridge() {
	const info = usePlayerInfo();
	const actions = usePlayerActions();
	const nextEpisode = usePlayerNextEpisode();
	const status = usePlayerStatus();
	const { playbackRate } = usePlayerVolume();
	const time = usePlayerTime();

	usePlayerMediaSession({
		videoRef: actions.videoRef,
		userPlayIntentRef: actions.userPlayIntentRef,
		title: info.title,
		currentEpisode: nextEpisode.currentEpisode,
		nextEpisode: nextEpisode.nextEpisode,
		duration: info.duration,
		currentTime: time.currentTime,
		playbackRate,
		isPaused: status.isPaused,
		seek: actions.seek,
		getAbsoluteTime: actions.getAbsoluteTime,
		playNextEpisode: nextEpisode.playNextEpisode,
	});

	return null;
}

// Publishes the player's live state and actions to plugin surfaces. Just like
// the media-session bridge above, it is a leaf: the chrome itself never follows
// the playhead. Playback decisions stay with the controller — the callbacks
// only forward to the actions the real controls use.
function PlayerBridgeSync() {
	const info = usePlayerInfo();
	const actions = usePlayerActions();
	const status = usePlayerStatus();
	const { volume, isMuted, playbackRate } = usePlayerVolume();
	const { bufferedRanges } = usePlayerProgressRanges();
	const time = usePlayerTime();

	useEffect(() => {
		setPlayerBridgeState({
			currentTime: time.currentTime,
			duration: info.duration,
			mediaFileId: info.mediaFileId,
			sessionId: info.sessionId,
			paused: status.isPaused,
			rate: playbackRate,
			volume,
			buffered: bufferedRanges,
			play() {
				const video = actions.videoRef.current;
				if (!video) return;

				if (video.paused) actions.setUserPlayIntent(togglePlayPause(video));
				else actions.setUserPlayIntent(true);
			},
			pause() {
				const video = actions.videoRef.current;
				if (!video) return;

				if (!video.paused) actions.setUserPlayIntent(togglePlayPause(video));
				else actions.setUserPlayIntent(false);
			},
			seek(position: number) {
				detach(actions.seek(position));
			},
			setRate(rate: number) {
				actions.setPlaybackRate(rate);
			},
			setVolume(value: number) {
				if (value > 0 && isMuted) actions.setMuted(false);
				actions.setVolume(value);
			},
		});
	}, [
		time.currentTime,
		info.duration,
		info.mediaFileId,
		info.sessionId,
		status.isPaused,
		playbackRate,
		volume,
		isMuted,
		bufferedRanges,
		actions,
	]);

	useEffect(() => () => setPlayerBridgeState({}), []);

	return null;
}

// ---------------------------------------------------------------------------
// Footer dialog shells — the trigger stays eager so the footer buttons exist
// from the first paint; the lazy content (dialog/drawer/menu chunk) mounts on
// first open and stays mounted (exit animations and internal state preserved).
// Hovering/focusing a trigger warms its chunk so the first open stays instant.
// ---------------------------------------------------------------------------

function useLazyDialogShell(preload: () => Promise<unknown>) {
	const [open, setOpen] = useState(false);
	const [everOpened, setEverOpened] = useState(false);
	const triggerRef = useRef<HTMLButtonElement | null>(null);
	const warmedRef = useRef(false);
	const openNow = () => {
		setEverOpened(true);
		setOpen(true);
	};
	const warm = () => {
		if (warmedRef.current) return;
		warmedRef.current = true;
		detach(preload());
	};

	return { open, setOpen, everOpened, triggerRef, openNow, warm };
}

function PlayerDialogTrigger({
	description,
	ariaLabel,
	haspopup,
	open,
	triggerRef,
	onOpen,
	onWarm,
	className,
	children,
}: {
	description: string;
	ariaLabel?: string;
	haspopup: "dialog" | "menu";
	open: boolean;
	triggerRef: RefObject<HTMLButtonElement | null>;
	onOpen: () => void;
	onWarm: () => void;
	className?: string;
	children: ReactNode;
}) {
	return (
		<PlayerControlButton
			description={description}
			ariaLabel={ariaLabel ?? description}
			className={className}
			render={
				<button
					type="button"
					ref={triggerRef}
					aria-label={ariaLabel ?? description}
					aria-haspopup={haspopup}
					aria-expanded={open}
					onClick={(event) => {
						// Safari does not focus buttons on click; Base UI returns focus to the previously focused element on close.
						event.currentTarget.focus();
						onOpen();
					}}
					onPointerEnter={onWarm}
					onFocus={onWarm}
				/>
			}
		>
			{children}
		</PlayerControlButton>
	);
}

function PlayerChaptersTrigger() {
	const chapters = usePlayerInfo().chapters ?? [];
	const shell = useLazyDialogShell(preloadChaptersDrawer);

	if (chapters.length === 0) return null;

	return (
		<>
			<PlayerDialogTrigger
				description={m.player_chapters()}
				haspopup="dialog"
				open={shell.open}
				triggerRef={shell.triggerRef}
				onOpen={shell.openNow}
				onWarm={shell.warm}
			>
				<ListVideo className="size-5" aria-hidden="true" />
			</PlayerDialogTrigger>
			{shell.everOpened && (
				<Suspense fallback={null}>
					<PlayerChaptersDrawer open={shell.open} onOpenChange={shell.setOpen} finalFocusRef={shell.triggerRef} />
				</Suspense>
			)}
		</>
	);
}

function PlayerEpisodesTrigger({ episodesTrigger }: { episodesTrigger?: { isCollectionMode: boolean } | null }) {
	const shell = useLazyDialogShell(preloadEpisodesDrawer);

	if (!episodesTrigger) return null;

	const label = episodesTrigger.isCollectionMode ? m.web_movie_collection() : m.player_seasons_and_episodes();

	return (
		<>
			<PlayerDialogTrigger
				description={label}
				haspopup="dialog"
				open={shell.open}
				triggerRef={shell.triggerRef}
				onOpen={shell.openNow}
				onWarm={shell.warm}
			>
				{episodesTrigger.isCollectionMode ? (
					<Layers className="size-5" aria-hidden="true" />
				) : (
					<SquareStack className="size-5" aria-hidden="true" />
				)}
			</PlayerDialogTrigger>
			{shell.everOpened && (
				<Suspense fallback={null}>
					<PlayerEpisodesDrawer open={shell.open} onOpenChange={shell.setOpen} finalFocusRef={shell.triggerRef} />
				</Suspense>
			)}
		</>
	);
}

function PlayerAudioSubtitlesTrigger() {
	const shell = useLazyDialogShell(preloadAudioSubtitlesDialog);

	return (
		<>
			<PlayerDialogTrigger
				description={m.player_audio_subtitles()}
				haspopup="dialog"
				open={shell.open}
				triggerRef={shell.triggerRef}
				onOpen={shell.openNow}
				onWarm={shell.warm}
			>
				<Subtitles className="size-5" aria-hidden="true" />
			</PlayerDialogTrigger>
			{shell.everOpened && (
				<Suspense fallback={null}>
					<PlayerAudioSubtitlesDialog open={shell.open} onOpenChange={shell.setOpen} finalFocusRef={shell.triggerRef} />
				</Suspense>
			)}
		</>
	);
}

function PlayerSleepTimerTrigger() {
	const sleepTimer = useSleepTimer();
	const shell = useLazyDialogShell(preloadSleepTimerMenu);

	return (
		<>
			<PlayerDialogTrigger
				description={m.player_sleep_timer()}
				haspopup="menu"
				open={shell.open}
				triggerRef={shell.triggerRef}
				onOpen={shell.openNow}
				onWarm={shell.warm}
				className={sleepTimer.kind === "off" ? undefined : "text-primary"}
			>
				<Moon className="size-5" aria-hidden="true" />
			</PlayerDialogTrigger>
			{shell.everOpened && (
				<Suspense fallback={null}>
					<PlayerSleepTimerMenu open={shell.open} onOpenChange={shell.setOpen} anchorRef={shell.triggerRef} />
				</Suspense>
			)}
		</>
	);
}

function PlayerSettingsTrigger({
	triggerRef,
	onOpenShortcuts,
	onOpenEqualizer,
	shortcutsDisabled,
	onShortcutsDisabledChange,
}: {
	/** Shared with the equalizer drawer, whose close returns focus to this button. */
	triggerRef?: RefObject<HTMLButtonElement | null>;
	onOpenShortcuts?: () => void;
	onOpenEqualizer?: () => void;
	shortcutsDisabled?: boolean;
	onShortcutsDisabledChange?: (disabled: boolean) => void;
}) {
	const shell = useLazyDialogShell(preloadSettingsMenu);
	const dialogTriggerRef = triggerRef ?? shell.triggerRef;

	return (
		<>
			<PlayerDialogTrigger
				description={m.player_settings_word()}
				ariaLabel={m.player_settings_heading()}
				haspopup="dialog"
				open={shell.open}
				triggerRef={dialogTriggerRef}
				onOpen={shell.openNow}
				onWarm={shell.warm}
			>
				<Settings className="size-5" aria-hidden="true" />
			</PlayerDialogTrigger>
			{shell.everOpened && (
				<Suspense fallback={null}>
					<PlayerSettingsMenu
						open={shell.open}
						onOpenChange={shell.setOpen}
						finalFocusRef={dialogTriggerRef}
						onOpenShortcuts={onOpenShortcuts}
						onOpenEqualizer={onOpenEqualizer}
						shortcutsDisabled={shortcutsDisabled}
						onShortcutsDisabledChange={onShortcutsDisabledChange}
					/>
				</Suspense>
			)}
		</>
	);
}

// Live-playhead bridge for footer plugin buttons — same isolation as above:
// PluginSlotHost needs currentTime, but the surface must not.
function PlayerFooterPlugins() {
	const player = usePlayerBridgeState();
	const buttonClassName = "h-10 rounded-full border-white/20 bg-white/5 text-white hover:bg-white/10";

	return (
		<>
			<PluginSlotHost name="player-footer" buttonClassName={buttonClassName} playerContext={player} />
			<PluginSlotHost name="player-controls" buttonClassName={buttonClassName} playerContext={player} />
		</>
	);
}
