import type { MediaFileChapter } from "@reelvault/sdk/client";
import { useEffect, useRef } from "react";

import { detach } from "@/lib/detach";
import { moveFocus, type SpatialDirection } from "@/lib/spatial-navigation";
import { m } from "@/paraglide/messages";
import { isTvDevice } from "@/utils/tv-device";

import { showPlayerFeedback } from "../components/player-feedback-hud.store";
import type { PlayerActionsValue } from "../player-context";
import { MAX_PLAYER_VOLUME } from "../utils/player-audio-boost";
import { frameStepTarget } from "../utils/player-fps";
import type { SeekStep, TvSeekMode } from "../utils/player-preferences.storage";
import { resolveSeekTarget, resolveTvSeekTarget } from "../utils/player-seek-step";
import { nextPlaybackRate } from "../utils/player-speed";
import { supportsPictureInPicture, toggleFullscreen, togglePiP, togglePlayPause } from "../utils/player-utils";
import { isBitmapSubtitle } from "../utils/player.types";

interface UsePlayerShortcutsProps {
	revealControls?: () => void;
	/** Controller actions (video ref + playback commands) — read through stateRef, never during render. */
	actions: PlayerActionsValue;
	duration: number;
	volume: number;
	isMuted: boolean;
	subtitles: Array<{ id: string; format?: string; label?: string | null; language: string }>;
	selectedSubtitleId: string | undefined;
	setSelectedSubtitleId: (id: string | undefined) => void;
	subtitleOffset?: number;
	adjustSubtitleOffset?: (delta: number) => void;
	setSubtitleOffset?: (offset: number) => void;
	seekStep: SeekStep;
	tvSeekMode: TvSeekMode;
	chapters: MediaFileChapter[];
	/** Source fps, when the server's media data includes it; frame stepping falls back to 1/24. */
	mediaFps?: number;
	toggleDiagnostics: () => void;
	hasNextEpisode: boolean;
	playNextEpisode: () => void;
	onOpenShortcuts: () => void;
	onUserActivity?: () => void;
	isDisabled?: boolean;
}

/** The props snapshot the keydown handler reads per event (stateRef mirrors the props with defaults applied). */
interface ShortcutState {
	duration: number;
	volume: number;
	isMuted: boolean;
	subtitles: UsePlayerShortcutsProps["subtitles"];
	selectedSubtitleId: string | undefined;
	setSelectedSubtitleId: (id: string | undefined) => void;
	subtitleOffset: number;
	adjustSubtitleOffset?: (delta: number) => void;
	setSubtitleOffset?: (offset: number) => void;
	seekStep: SeekStep;
	tvSeekMode: TvSeekMode;
	chapters: MediaFileChapter[];
	mediaFps?: number;
	actions: PlayerActionsValue;
	toggleDiagnostics: () => void;
	hasNextEpisode: boolean;
	playNextEpisode: () => void;
	onOpenShortcuts: () => void;
	onUserActivity?: () => void;
	isDisabled: boolean;
}

/** Arrow keys that move focus between the player's control buttons on TV. */
const TV_ARROW_DIRECTIONS: Partial<Record<string, SpatialDirection>> = {
	ArrowUp: "up",
	ArrowDown: "down",
	ArrowLeft: "left",
	ArrowRight: "right",
};

/** Keys that keep acting while held (seek, volume, speed, frame step, subtitle delay); every other shortcut fires once per press. */
const REPEATABLE_KEYS = new Set([
	"ArrowLeft",
	"ArrowRight",
	"ArrowUp",
	"ArrowDown",
	"j",
	"J",
	"l",
	"L",
	",",
	".",
	"<",
	">",
	"g",
	"G",
	"h",
	"H",
]);

/** Keys an equalizer band slider consumes itself; they never become playback shortcuts while the slider has focus. */
const SLIDER_OWNED_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);

function focusFirstPlayerControl(): void {
	document.querySelector<HTMLElement>("[data-player-chrome] button:not(:disabled)")?.focus();
}

/** Shortcuts only act while the page is visible and the window focused; a background tab must not drive playback. */
function isDocumentActiveForShortcuts(): boolean {
	return typeof document === "undefined" || (document.visibilityState === "visible" && document.hasFocus());
}

/**
 * Whether the event's target/overlay owns the key: browser modifier combos, form fields and
 * editable elements, open menus/listboxes/popovers and modal dialogs all keep their keys.
 * The one exception is the non-modal equalizer drawer: focus on a band slider keeps the
 * playback shortcuts except the keys the slider itself owns (arrows, Home, End), while every
 * other control in a dialog (preset buttons included — Space must activate them) stays blocked.
 */
function isShortcutTargetBlocked(e: KeyboardEvent): boolean {
	// Modifier combinations (except Shift for "?") stay with the browser (Ctrl+F, Ctrl+P, Alt+Left, Cmd+C).
	if (e.ctrlKey || e.altKey || e.metaKey) return true;

	const target = e.target;
	if (target instanceof HTMLElement) {
		const tagName = target.tagName;
		if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT" || target.isContentEditable) {
			return true;
		}

		const dialog = target.closest('[role="dialog"]');
		const onEqualizerSlider = dialog?.hasAttribute("data-player-nonmodal") && target.closest('[role="slider"]') !== null;
		if (onEqualizerSlider) {
			if (SLIDER_OWNED_KEYS.has(e.key)) return true;
		} else if (
			dialog ||
			target.closest('[role="menu"]') ||
			target.closest('[role="listbox"]') ||
			target.closest("[data-radix-popper-content-wrapper]")
		) {
			return true;
		}
	}

	// Any open modal dialog blocks shortcuts too; the non-modal equalizer drawer is excluded.
	return document.querySelector('[role="dialog"][data-state="open"]:not([data-player-nonmodal])') !== null;
}

/** Space on a focused control must activate that control (mute, menu, fullscreen), not toggle playback. */
function isSpaceOnInteractiveControl(e: KeyboardEvent): boolean {
	return (
		e.key === " " &&
		e.target instanceof HTMLElement &&
		e.target.closest("button, a, [role='button'], [role='link'], [role='menuitem']") !== null
	);
}

/**
 * TV D-pad handling: inside the on-screen controls the arrows move focus; with focus on the
 * video, Down reveals the controls and left/right are the remote's relative seek keys.
 * Returns true when the press was consumed (the caller must not dispatch further).
 */
function handleTvShortcut(e: KeyboardEvent, state: ShortcutState, video: HTMLVideoElement, revealControls?: () => void): boolean {
	if (!isTvDevice()) return false;

	const target = e.target;
	const inControls = target instanceof HTMLElement && target.closest("[data-player-chrome]") !== null;
	const direction = TV_ARROW_DIRECTIONS[e.key];
	if (inControls && direction) {
		e.preventDefault();
		moveFocus(direction);

		return true;
	}

	if (inControls && (e.key === "Enter" || e.key === " ")) return true;

	if (!inControls && e.key === "ArrowDown" && revealControls) {
		e.preventDefault();
		revealControls();
		requestAnimationFrame(focusFirstPlayerControl);

		return true;
	}

	// With focus on the video, left/right are the remote's relative seek keys.
	// Keyboard seek shortcuts (J/L and the stored seek step) stay unchanged.
	if (!inControls && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
		const dpadDirection: -1 | 1 = e.key === "ArrowLeft" ? -1 : 1;
		const tvDuration = state.duration > 0 ? state.duration : Number.POSITIVE_INFINITY;
		const tvTarget = resolveTvSeekTarget(
			state.chapters,
			state.actions.getAbsoluteTime(video.currentTime),
			state.tvSeekMode,
			dpadDirection,
			tvDuration,
		);
		if (tvTarget !== null) {
			e.preventDefault();
			detach(() => state.actions.seek(tvTarget));
			showPlayerFeedback({ type: "seek", value: tvTarget });
		}

		return true;
	}

	return false;
}

/** C toggles subtitles off, or back on to the last-used (else first compatible text) track. */
function toggleSubtitles(state: ShortcutState, lastSubtitleIdRef: { current: string | null }): void {
	const { selectedSubtitleId: currentSubId, setSelectedSubtitleId: setSubId, subtitles: subtitleList } = state;
	if (currentSubId) {
		lastSubtitleIdRef.current = currentSubId;
		setSubId(undefined);
		showPlayerFeedback({ type: "subtitles", label: m.player_subtitles_disabled() });

		return;
	}

	// Pick first compatible text subtitle (skip bitmap PGS/VobSub formats)
	const validSubtitles = subtitleList.filter((s) => !isBitmapSubtitle(s.format));
	const fallback = validSubtitles.find((s) => s.id === lastSubtitleIdRef.current) ?? validSubtitles[0];
	if (fallback) {
		setSubId(fallback.id);
		showPlayerFeedback({
			type: "subtitles",
			label: m.player_subtitles_label({ label: fallback.label ?? fallback.language.toUpperCase() }),
		});
	} else {
		showPlayerFeedback({ type: "subtitles", label: m.player_no_subtitles_available() });
	}
}

/** G/H shift the subtitle delay by ∓100ms and echo the new offset. */
function shiftSubtitleDelay(state: ShortcutState, delta: number): void {
	const adjust = state.adjustSubtitleOffset;
	if (!adjust) return;

	adjust(delta);
	const next = Math.round((state.subtitleOffset + delta) * 10) / 10;
	showPlayerFeedback({
		type: "subtitles",
		label: m.player_subtitle_offset_label({ offset: next > 0 ? `+${next.toFixed(1)}` : next.toFixed(1) }),
	});
}

/** The shortcut table itself: one case per key, each owning its preventDefault/feedback rules. */
function dispatchPlayerShortcut(
	e: KeyboardEvent,
	state: ShortcutState,
	video: HTMLVideoElement,
	lastSubtitleIdRef: { current: string | null },
): void {
	const {
		duration: mediaDuration,
		volume: currentVol,
		isMuted: currentMuted,
		seekStep: currentSeekStep,
		mediaFps: currentMediaFps,
		actions: controller,
		toggleDiagnostics: toggleDiag,
		hasNextEpisode: canNext,
		playNextEpisode: doPlayNext,
		onOpenShortcuts: openShortcutsDialog,
	} = state;
	const { seek: doSeek, getAbsoluteTime: getAbsTime, setVolume: setVol, setMuted: setMute } = controller;

	switch (e.key) {
		// Play / Pause
		case " ":
		case "k":
		case "K":
			e.preventDefault();
			controller.userPlayIntentRef.current = togglePlayPause(video);
			showPlayerFeedback({ type: video.paused ? "pause" : "play" });
			break;

		// Fullscreen
		case "f":
		case "F": {
			e.preventDefault();
			const wasFullscreen = Boolean(document.fullscreenElement);
			toggleFullscreen(video);

			showPlayerFeedback({ type: "fullscreen", value: !wasFullscreen });
			break;
		}

		// Mute
		case "m":
		case "M": {
			e.preventDefault();
			const nextMuted = !currentMuted;
			setMute(nextMuted);
			showPlayerFeedback({ type: "volume", value: nextMuted ? 0 : currentVol, label: nextMuted ? "muted" : undefined });
			break;
		}

		// Seek backwards by the stored step (15 or 30 seconds)
		case "ArrowLeft":
		case "j":
		case "J": {
			e.preventDefault();
			const currentAbs = getAbsTime(video.currentTime);
			const targetTime = resolveSeekTarget(currentAbs, currentSeekStep, -1);
			detach(() => doSeek(targetTime));
			showPlayerFeedback({ type: "seek", delta: -currentSeekStep, value: targetTime });
			break;
		}

		// Seek forwards by the stored step (15 or 30 seconds)
		case "ArrowRight":
		case "l":
		case "L": {
			e.preventDefault();
			const currentAbs = getAbsTime(video.currentTime);
			const maxDuration = mediaDuration > 0 ? mediaDuration : Number.POSITIVE_INFINITY;
			const targetTime = resolveSeekTarget(currentAbs, currentSeekStep, 1, maxDuration);
			detach(() => doSeek(targetTime));
			showPlayerFeedback({ type: "seek", delta: currentSeekStep, value: targetTime });
			break;
		}

		// Frame step — paused only, using the media fps when known.
		case ",":
		case ".": {
			e.preventDefault();
			const currentAbs = getAbsTime(video.currentTime);
			const targetTime = frameStepTarget(currentAbs, e.key === "." ? 1 : -1, video.paused, currentMediaFps);
			if (targetTime === undefined) break;

			detach(() => doSeek(targetTime));
			showPlayerFeedback({ type: "seek", value: targetTime });
			break;
		}

		// Volume Up (+5%)
		case "ArrowUp": {
			e.preventDefault();
			if (currentMuted) setMute(false);

			const newVol = Math.min(MAX_PLAYER_VOLUME, Math.round((currentVol + 0.05) * 100) / 100);
			setVol(newVol);
			showPlayerFeedback({ type: "volume", value: newVol });
			break;
		}

		// Volume Down (-5%)
		case "ArrowDown": {
			e.preventDefault();
			const newVol = Math.max(0, Math.round((currentVol - 0.05) * 100) / 100);
			if (newVol === 0) {
				setMute(true);
				showPlayerFeedback({ type: "volume", value: 0, label: "muted" });
			} else {
				if (currentMuted) setMute(false);

				setVol(newVol);
				showPlayerFeedback({ type: "volume", value: newVol });
			}

			break;
		}

		// Playback speed down / up through the settings speed steps
		case "<":
		case ">": {
			e.preventDefault();
			const nextRate = nextPlaybackRate(video.playbackRate, e.key === ">" ? 1 : -1);
			controller.setPlaybackRate(nextRate);
			showPlayerFeedback({ type: "speed", value: nextRate });
			break;
		}

		// Subtitles Toggle
		case "c":
		case "C":
			e.preventDefault();
			toggleSubtitles(state, lastSubtitleIdRef);
			break;

		// Subtitles delay -100ms (G) / advance +100ms (H)
		case "g":
		case "G":
			e.preventDefault();
			shiftSubtitleDelay(state, -0.1);
			break;

		case "h":
		case "H":
			e.preventDefault();
			shiftSubtitleDelay(state, 0.1);
			break;

		// Next Episode
		case "n":
		case "N":
			e.preventDefault();
			if (canNext) {
				doPlayNext();
			}

			break;

		// Picture-in-Picture
		case "p":
		case "P":
			if (!supportsPictureInPicture()) break;
			e.preventDefault();
			togglePiP(video);
			break;

		// Diagnostics Panel
		case "d":
		case "D":
		case "i":
		case "I":
			e.preventDefault();
			toggleDiag();
			break;

		// Shortcuts help dialog
		case "?":
			e.preventDefault();
			openShortcutsDialog();
			break;

		// Percent seeks (0..9)
		case "0":
		case "1":
		case "2":
		case "3":
		case "4":
		case "5":
		case "6":
		case "7":
		case "8":
		case "9":
			if (mediaDuration > 0) {
				e.preventDefault();
				const percent = Number(e.key) * 10;
				const targetTime = (percent / 100) * mediaDuration;
				detach(() => doSeek(targetTime));
				showPlayerFeedback({ type: "seek", value: targetTime });
			}

			break;

		// Home (Seek to start)
		case "Home":
			e.preventDefault();
			detach(() => doSeek(0));
			showPlayerFeedback({ type: "seek", value: 0 });
			break;

		// End (Seek to end)
		case "End":
			if (mediaDuration > 0) {
				e.preventDefault();
				detach(() => doSeek(mediaDuration));
			}

			break;

		default:
			break;
	}
}

export function usePlayerShortcuts({
	actions,
	revealControls,
	duration,
	volume,
	isMuted,
	subtitles,
	selectedSubtitleId,
	setSelectedSubtitleId,
	subtitleOffset = 0,
	adjustSubtitleOffset,
	setSubtitleOffset,
	seekStep,
	tvSeekMode,
	chapters,
	mediaFps,
	toggleDiagnostics,
	hasNextEpisode,
	playNextEpisode,
	onOpenShortcuts,
	onUserActivity,
	isDisabled = false,
}: UsePlayerShortcutsProps) {
	const lastSubtitleIdRef = useRef<string | null>(null);

	const stateRef = useRef<ShortcutState>({
		duration,
		volume,
		isMuted,
		subtitles,
		selectedSubtitleId,
		setSelectedSubtitleId,
		subtitleOffset,
		adjustSubtitleOffset,
		setSubtitleOffset,
		seekStep,
		tvSeekMode,
		chapters,
		mediaFps,
		actions,
		toggleDiagnostics,
		hasNextEpisode,
		playNextEpisode,
		onOpenShortcuts,
		onUserActivity,
		isDisabled,
	});

	useEffect(() => {
		stateRef.current = {
			duration,
			volume,
			isMuted,
			subtitles,
			selectedSubtitleId,
			setSelectedSubtitleId,
			subtitleOffset,
			adjustSubtitleOffset,
			setSubtitleOffset,
			seekStep,
			tvSeekMode,
			chapters,
			mediaFps,
			actions,
			toggleDiagnostics,
			hasNextEpisode,
			playNextEpisode,
			onOpenShortcuts,
			onUserActivity,
			isDisabled,
		};
	});

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			const state = stateRef.current;
			if (state.isDisabled) return;
			if (!isDocumentActiveForShortcuts()) return;
			if (isShortcutTargetBlocked(e)) return;

			const video = state.actions.videoRef.current;
			if (!video) return;

			// A held key repeats keydown: a held Space, K, F, M or C would flip playback, fullscreen, mute or
			// subtitles back and forth many times a second.
			if (e.repeat && !REPEATABLE_KEYS.has(e.key)) {
				if (e.key === " ") e.preventDefault();

				return;
			}

			state.onUserActivity?.();

			// On TV the D-pad moves focus between the control buttons while they are on screen. Elsewhere the arrows seek and
			// set the volume, and Down shows the controls when focus is still on the video.
			if (handleTvShortcut(e, state, video, revealControls)) return;
			if (isSpaceOnInteractiveControl(e)) return;

			dispatchPlayerShortcut(e, state, video, lastSubtitleIdRef);
		};

		window.addEventListener("keydown", handleKeyDown);

		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [revealControls]);
}
