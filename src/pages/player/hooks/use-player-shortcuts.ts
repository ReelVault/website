import type { MediaFileChapter } from "@reelvault/sdk/client";
import { useEffect, useRef } from "react";
import { detach } from "@/lib/detach";
import { moveFocus, type SpatialDirection } from "@/lib/spatial-navigation";
import { m } from "@/paraglide/messages";
import { isTvDevice } from "@/utils/tv-device";
import { showPlayerFeedback } from "../components/player-feedback-hud.store";
import type { PlayerActionsValue } from "../player-context";
import { isBitmapSubtitle } from "../utils/player.types";
import { MAX_PLAYER_VOLUME } from "../utils/player-audio-boost";
import { frameStepTarget } from "../utils/player-fps";
import type { SeekStep, TvSeekMode } from "../utils/player-preferences.storage";
import { resolveSeekTarget, resolveTvSeekTarget } from "../utils/player-seek-step";
import { nextPlaybackRate } from "../utils/player-speed";
import { toggleFullscreen, togglePiP, togglePlayPause } from "../utils/player-utils";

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

	const stateRef = useRef({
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
		// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: one handler dispatches every player keyboard shortcut
		const handleKeyDown = (e: KeyboardEvent) => {
			if (stateRef.current.isDisabled) return;

			// 1. If page is hidden (minimized, tab in background) or window does not have focus, ignore
			if (typeof document !== "undefined" && (document.visibilityState !== "visible" || !document.hasFocus())) {
				return;
			}

			// 2. Ignore modifier key combinations (except Shift for "?") so browser shortcuts (Ctrl+F, Ctrl+P, Alt+Left, Cmd+C) work
			if (e.ctrlKey || e.altKey || e.metaKey) {
				return;
			}

			// 3. Ignore if user is interacting with form inputs, editable elements, or an open modal/dialog/drawer/menu
			const target = e.target;
			if (target instanceof HTMLElement) {
				const tagName = target.tagName;
				if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT" || target.isContentEditable) {
					return;
				}

				const dialog = target.closest('[role="dialog"]');
				// Inside the non-modal equalizer drawer a focused band slider keeps the playback
				// shortcuts: letters and Space still reach the player, while the keys the slider
				// itself owns (arrows, Home, End) keep tuning the band. Every other control in a
				// dialog (preset buttons included — Space must activate them) stays blocked.
				const onEqualizerSlider = dialog?.hasAttribute("data-player-nonmodal") && target.closest('[role="slider"]') !== null;
				if (onEqualizerSlider) {
					if (SLIDER_OWNED_KEYS.has(e.key)) return;
				} else if (
					dialog ||
					target.closest('[role="menu"]') ||
					target.closest('[role="listbox"]') ||
					target.closest("[data-radix-popper-content-wrapper]")
				) {
					return;
				}
			}

			// Also check if any modal dialog is currently open in the document. The
			// equalizer drawer is non-modal (marked `data-player-nonmodal`), so
			// playback shortcuts keep working while it is being tuned.
			const openModal = document.querySelector('[role="dialog"][data-state="open"]:not([data-player-nonmodal])');
			if (openModal) {
				return;
			}

			const { actions: controller } = stateRef.current;
			const video = controller.videoRef.current;
			if (!video) return;

			// A held key repeats keydown: a held Space, K, F, M or C would flip playback, fullscreen, mute or
			// subtitles back and forth many times a second.
			if (e.repeat && !REPEATABLE_KEYS.has(e.key)) {
				if (e.key === " ") e.preventDefault();

				return;
			}

			const {
				duration: mediaDuration,
				volume: currentVol,
				isMuted: currentMuted,
				subtitles: subtitleList,
				selectedSubtitleId: currentSubId,
				setSelectedSubtitleId: setSubId,
				seekStep: currentSeekStep,
				mediaFps: currentMediaFps,
				actions: { seek: doSeek, getAbsoluteTime: getAbsTime, setVolume: setVol, setMuted: setMute },
				toggleDiagnostics: toggleDiag,
				hasNextEpisode: canNext,
				playNextEpisode: doPlayNext,
				onOpenShortcuts: openShortcutsDialog,
				onUserActivity: signalActivity,
			} = stateRef.current;

			signalActivity?.();

			// On TV the D-pad moves focus between the control buttons while they are on screen. Elsewhere the arrows seek and
			// set the volume, and Down shows the controls when focus is still on the video.
			if (isTvDevice()) {
				const inControls = target instanceof HTMLElement && target.closest("[data-player-chrome]") !== null;
				const direction = TV_ARROW_DIRECTIONS[e.key];
				if (inControls && direction) {
					e.preventDefault();
					moveFocus(direction);

					return;
				}

				if (inControls && (e.key === "Enter" || e.key === " ")) return;

				if (!inControls && e.key === "ArrowDown" && revealControls) {
					e.preventDefault();
					revealControls();
					requestAnimationFrame(focusFirstPlayerControl);

					return;
				}

				// With focus on the video, left/right are the remote's relative seek keys.
				// Keyboard seek shortcuts (J/L and the stored seek step) stay unchanged.
				if (!inControls && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
					const dpadDirection: -1 | 1 = e.key === "ArrowLeft" ? -1 : 1;
					const tvDuration = mediaDuration > 0 ? mediaDuration : Number.POSITIVE_INFINITY;
					const tvTarget = resolveTvSeekTarget(
						stateRef.current.chapters,
						getAbsTime(video.currentTime),
						stateRef.current.tvSeekMode,
						dpadDirection,
						tvDuration,
					);
					if (tvTarget !== null) {
						e.preventDefault();
						detach(() => doSeek(tvTarget));
						showPlayerFeedback({ type: "seek", value: tvTarget });
					}

					return;
				}
			}

			// Space on a focused control must activate that control (mute, menu,
			// fullscreen), not toggle playback.
			if (
				e.key === " " &&
				target instanceof HTMLElement &&
				target.closest("button, a, [role='button'], [role='link'], [role='menuitem']")
			) {
				return;
			}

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
					if (currentSubId) {
						lastSubtitleIdRef.current = currentSubId;
						setSubId(undefined);
						showPlayerFeedback({ type: "subtitles", label: m.player_subtitles_disabled() });
					} else {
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

					break;

				// Subtitles delay -100ms (G) / advance +100ms (H)
				case "g":
				case "G": {
					e.preventDefault();
					const adjust = stateRef.current.adjustSubtitleOffset;
					if (adjust) {
						adjust(-0.1);
						const next = Math.round((stateRef.current.subtitleOffset - 0.1) * 10) / 10;
						showPlayerFeedback({
							type: "subtitles",
							label: m.player_subtitle_offset_label({ offset: next > 0 ? `+${next.toFixed(1)}` : next.toFixed(1) }),
						});
					}

					break;
				}

				case "h":
				case "H": {
					e.preventDefault();
					const adjust = stateRef.current.adjustSubtitleOffset;
					if (adjust) {
						adjust(0.1);
						const next = Math.round((stateRef.current.subtitleOffset + 0.1) * 10) / 10;
						showPlayerFeedback({
							type: "subtitles",
							label: m.player_subtitle_offset_label({ offset: next > 0 ? `+${next.toFixed(1)}` : next.toFixed(1) }),
						});
					}

					break;
				}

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
		};

		window.addEventListener("keydown", handleKeyDown);

		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [revealControls]);
}
