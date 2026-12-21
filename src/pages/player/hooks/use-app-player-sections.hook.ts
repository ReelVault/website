import type Hls from "hls.js";
import { type RefObject, useEffect, useRef, useState } from "react";

import { reelvault } from "@/client/client";
import { detach, noopCleanup } from "@/lib/detach";
import { importWithTimeout } from "@/lib/with-timeout";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import type { PlayerActionsValue } from "../player-context";
import { applyRecoveryProgress, hasRecoveryProgress, type HlsRecoveryState, planHlsRecovery } from "../utils/hls-recovery-policy";
import { isAudioPipelineActive } from "../utils/player-audio-boost";
import { AUTO_DEGRADE_HD_TARGET_KBPS, planAutoDegrade } from "../utils/player-auto-degrade";
import { toPlaybackError } from "../utils/player-preferences.storage";
import { toggleFullscreen } from "../utils/player-utils";
import { usePlayerTouchGestures } from "./use-player-touch-gestures";

/** The fields of an hls.js error payload that the recovery code reads. */
interface HlsErrorData {
	fatal?: boolean;
	details?: string;
	response?: { code?: number };
	type?: string;
	context?: { url?: string };
}

interface StallSettings {
	maxBitrate?: number;
	onQualityChange: (bitrate?: number) => void;
}

// A stream that stops delivering progress while the player waits cannot spin
// forever. The window is generous because a long server seek or slow first
// transcode can legitimately wait; only then surface the error overlay.
const BUFFERING_WATCHDOG_MS = 90_000;

/**
 * hls.js is large and only HLS playback needs it, so it loads on first player mount. The light build
 * drops alternate audio, subtitle tracks, EME, CMCD and interstitials: the server streams single-variant
 * fMP4 HLS and the app renders its own subtitles, so none of them are used.
 */
async function loadHlsClass(): Promise<typeof Hls | null> {
	try {
		const mod = await importWithTimeout(() => import("hls.js/light"), "hls.js");

		return mod.default;
	} catch (error: unknown) {
		console.error("Failed to load hls.js", error);

		return null;
	}
}

/** Loads hls.js on mount; without it the loading overlay must be failed explicitly. */
export function useHlsModuleLoader(actionsRef: RefObject<PlayerActionsValue>) {
	const [hlsModule, setHlsModule] = useState<{ cls: typeof Hls } | null>(null);

	useEffect(() => {
		const controller = new AbortController();
		detach(async () => {
			const cls = await loadHlsClass();
			if (controller.signal.aborted) return;

			if (cls) {
				setHlsModule({ cls });

				return;
			}

			// Without hls.js the video never gets a source, so the loading overlay
			// used to spin forever. Surface the failure through the player's error UI.
			actionsRef.current.setPlayerError(true);
			toast.error(m.player_playback_start_failed());
		});

		return () => {
			controller.abort();
		};
	}, [actionsRef]);

	return hlsModule;
}

/** HLS.js initialisation, bounded recovery and the one-shot bandwidth degrade. */
export function useHlsMediaInitialization<S extends StallSettings>({
	hlsModule,
	playlistUrl,
	sessionId,
	actionsRef,
	playerSettingsRef,
	hlsRecoveryStateRef,
	wasPlayingBeforeReloadRef,
}: {
	hlsModule: { cls: typeof Hls } | null;
	playlistUrl: string;
	sessionId: string;
	actionsRef: RefObject<PlayerActionsValue>;
	playerSettingsRef: RefObject<S>;
	hlsRecoveryStateRef: RefObject<HlsRecoveryState>;
	wasPlayingBeforeReloadRef: RefObject<boolean>;
}) {
	const autoDegradeUsedRef = useRef(false);
	const lastMissingProbeAtRef = useRef(0);
	const lastAutoDegradeSessionRef = useRef<string | null>(null);

	useEffect(() => {
		const video = actionsRef.current.videoRef.current;
		if (!(video && hlsModule)) return noopCleanup;

		const HlsClass = hlsModule.cls;
		let hls: InstanceType<typeof Hls> | null = null;
		const { hlsRef } = actionsRef.current;

		// "Auto" quality + a stall caused by low bandwidth — degrade once instead
		// of stuttering until the user finds the quality menu themselves.
		const degradeOnStall = (data: HlsErrorData) => {
			if (data.details !== HlsClass.ErrorDetails.BUFFER_STALLED_ERROR) return;

			// The estimate is checked before the one-shot degrade is spent:
			// a stall with no usable estimate must not burn the only shot.
			const estimateKbps = Math.round((hls?.bandwidthEstimate ?? 0) / 1000);
			const plan = planAutoDegrade({
				used: autoDegradeUsedRef.current,
				maxBitrateSet: Boolean(playerSettingsRef.current.maxBitrate),
				estimateKbps,
			});
			if (!plan.consume || plan.target === undefined) return;

			autoDegradeUsedRef.current = true;
			playerSettingsRef.current.onQualityChange(plan.target);

			toast.info(
				m.player_slow_connection_quality({
					target: plan.target === AUTO_DEGRADE_HD_TARGET_KBPS ? m.player_quality_hd() : m.player_quality_saver_genitive(),
				}),
			);
		};

		const onError = (_event: unknown, data: HlsErrorData) => {
			if (!data.fatal) {
				degradeOnStall(data);

				return;
			}

			if (data.response?.code === 403) {
				actionsRef.current.handleSessionTerminated();

				return;
			}

			if (data.type === HlsClass.ErrorTypes.NETWORK_ERROR) {
				if (!data.context?.url || data.context.url.includes(sessionId)) {
					// Bounded recovery: one `startLoad` retry before a full session
					// reconnect (POST + playlist reload + teardown) is paid for.
					const plan = planHlsRecovery("network", hlsRecoveryStateRef.current, video.currentTime);
					hlsRecoveryStateRef.current = plan.state;
					if (plan.action === "startLoad") hls?.startLoad();
					else detach(() => actionsRef.current.reconnectAfterSessionExpiry());
				}
			} else if (data.type === HlsClass.ErrorTypes.MEDIA_ERROR) {
				// Bounded recovery: recover in place, then swap the audio codec
				// and recover again; repeated decode errors mean the session
				// itself is bad, and a fresh session is the actual fix. The
				// counters reset only after real progress (see onTimeUpdate).
				const plan = planHlsRecovery("media", hlsRecoveryStateRef.current, video.currentTime);
				hlsRecoveryStateRef.current = plan.state;
				if (plan.action === "recover") {
					hls?.recoverMediaError();
				} else if (plan.action === "swapAndRecover") {
					hls?.swapAudioCodec();
					hls?.recoverMediaError();
				} else {
					detach(() => actionsRef.current.reconnectAfterSessionExpiry());
				}
			} else {
				actionsRef.current.setPlayerError(true);
			}
		};

		if (HlsClass.isSupported()) {
			// Destroy-create per playlist: the cleanup below destroys the instance, so every
			// playlist change (seek/quality/session) builds a fresh Hls here — there is never
			// a surviving instance to reuse, and nothing is loading yet to stop.
			hls = new HlsClass({
				enableWorker: true,
				lowLatencyMode: false,
				// EVENT playlists (our growing transcode manifests, no ENDLIST until the
				// file ends) classify as `live` in hls.js. With the default startPosition
				// (-1 = auto), hls.js begins at the live edge — the fast encoder already
				// wrote many segments before the first manifest load, so playback started
				// "randomly" tens of seconds to minutes in. Pin the start to the playlist
				// beginning: local 0 is the session/seek-generation start.
				startPosition: 0,
				// Defaults buffer only ~30 s ahead (invisible on a long progress bar)
				// and keep everything behind the playhead forever. Buffer deeper for
				// stall resilience + a visible buffer layer; trim old segments.
				maxBufferLength: 90,
				maxBufferSize: 150_000_000,
				backBufferLength: 60,
				initialLiveManifestSize: 2,
				// Pass cookies for authenticated endpoints
				xhrSetup: (xhr, url) => {
					xhr.withCredentials = true;
					xhr.onloadend = () => {
						if (xhr.status === 403) {
							actionsRef.current.handleSessionTerminated();

							return;
						}

						if ((xhr.status === 404 || xhr.status === 410) && typeof url === "string" && url.includes(sessionId)) {
							// A 404 also lands here while the server restarts its stream inside a
							// live session (seek beyond the transcoded range). Probe the session
							// first: reconnect only when the server confirms it is gone.
							const now = Date.now();
							if (now - lastMissingProbeAtRef.current < 1_000) return;

							lastMissingProbeAtRef.current = now;
							detach(async () => {
								try {
									await reelvault.playbackSessions.keepAlive(sessionId);
								} catch (error: unknown) {
									const probeError = toPlaybackError(error);
									if (probeError.status === 403) actionsRef.current.handleSessionTerminated();
									else detach(() => actionsRef.current.reconnectAfterSessionExpiry());
								}
							});
						}
					};
				},
			});

			hls.on(HlsClass.Events.ERROR, onError);
			actionsRef.current.hlsRef.current = hls;
			hls.attachMedia(video);
			hls.loadSource(playlistUrl);
		} else if (video.canPlayType("application/vnd.apple.mpegurl")) {
			// Native HLS (Safari)
			video.src = playlistUrl;
		} else {
			actionsRef.current.setPlayerError(true);
		}

		return () => {
			// Capture intent before pause(): if the user had paused, the reload that
			// follows (seek/quality change/session reconnect) must NOT auto-resume.
			wasPlayingBeforeReloadRef.current = !video.paused;
			video.pause();
			video.removeAttribute("src");
			video.load();
			if (hls) {
				hls.off(HlsClass.Events.ERROR, onError);
				hls.destroy();
				hlsRef.current = null;
			}
		};
	}, [playlistUrl, sessionId, hlsModule, actionsRef, playerSettingsRef, hlsRecoveryStateRef, wasPlayingBeforeReloadRef]);

	// One bandwidth-triggered quality drop per session — reconnects start fresh.
	useEffect(() => {
		if (lastAutoDegradeSessionRef.current === sessionId) return;

		lastAutoDegradeSessionRef.current = sessionId;
		autoDegradeUsedRef.current = false;
	}, [sessionId]);
}

/** Native <video> DOM event wiring for the shared media element. */
export function useNativeVideoEvents({
	actionsRef,
	hlsRecoveryStateRef,
	wasPlayingBeforeReloadRef,
}: {
	actionsRef: RefObject<PlayerActionsValue>;
	hlsRecoveryStateRef: RefObject<HlsRecoveryState>;
	wasPlayingBeforeReloadRef: RefObject<boolean>;
}) {
	const nativeRecoveryAttemptsRef = useRef(0);
	// Playhead position of the last native error; the counter resets only
	// after playback advances past it (same rule as the hls.js counters).
	const nativeErrorPositionRef = useRef<number | null>(null);
	const hasStartedInitialPlayRef = useRef(false);

	useEffect(() => {
		const video = actionsRef.current.videoRef.current;
		if (!video) return noopCleanup;

		let bufferingWatchdogActive = false;
		let bufferingWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
		const clearBufferingWatchdog = () => {
			bufferingWatchdogActive = false;
			if (bufferingWatchdogTimer === null) return;

			clearTimeout(bufferingWatchdogTimer);
			bufferingWatchdogTimer = null;
		};
		const armBufferingWatchdog = () => {
			if (!bufferingWatchdogActive) return;

			if (bufferingWatchdogTimer !== null) {
				clearTimeout(bufferingWatchdogTimer);
				bufferingWatchdogTimer = null;
			}
			if (video.paused) return;

			bufferingWatchdogTimer = setTimeout(() => {
				bufferingWatchdogTimer = null;
				bufferingWatchdogActive = false;
				if (video.paused) return;

				actionsRef.current.setIsBuffering(false);
				actionsRef.current.setPlayerError(true);
			}, BUFFERING_WATCHDOG_MS);
		};
		const startBufferingWatchdog = () => {
			bufferingWatchdogActive = true;
			armBufferingWatchdog();
		};

		const onCanPlay = () => {
			clearBufferingWatchdog();
			actionsRef.current.restorePlaybackPosition();
			// Saved position still pending — keep the loading overlay up and let the
			// controller's initial resume seek place us at the right spot first,
			// instead of visibly starting from 0 and jumping forward a second later.
			if (actionsRef.current.isPlaybackHeld()) {
				actionsRef.current.setCanPlay(true);

				return;
			}

			// Auto-play only on first start, after a reload that interrupted active
			// playback, or when already playing — and never against the user's last
			// explicit play/pause decision. A user pause must stick across playlist
			// reloads (seek, quality change, session reconnect). The was-playing flag
			// describes exactly one reload: consume it so a later canplay (e.g. after
			// recoverMediaError) cannot replay a long-paused stream.
			const wasPlayingBeforeReload = wasPlayingBeforeReloadRef.current;
			wasPlayingBeforeReloadRef.current = false;
			const shouldAutoPlay =
				actionsRef.current.userPlayIntentRef.current && (!hasStartedInitialPlayRef.current || wasPlayingBeforeReload || !video.paused);
			if (shouldAutoPlay) {
				hasStartedInitialPlayRef.current = true;
				detach(async () => {
					try {
						await video.play();
					} catch (err: unknown) {
						console.warn("Autoplay was blocked or deferred:", err);
						actionsRef.current.setIsPaused(true);
					}
				});
				actionsRef.current.setIsBuffering(false);
			} else {
				actionsRef.current.setIsBuffering(false);
			}

			actionsRef.current.setCanPlay(true);
			actionsRef.current.setPlayerError(false);
		};

		const onPlaying = () => {
			clearBufferingWatchdog();
			actionsRef.current.setIsBuffering(false);
			actionsRef.current.setIsPaused(false);
		};

		const onWaiting = () => {
			startBufferingWatchdog();
			actionsRef.current.setIsBuffering(true);
		};
		const onStalled = () => {
			startBufferingWatchdog();
			actionsRef.current.setIsBuffering(true);
		};
		const onPause = () => {
			clearBufferingWatchdog();
			actionsRef.current.setIsPaused(true);
			detach(() => actionsRef.current.syncPlaybackProgress(true));
		};
		const onPlay = () => {
			armBufferingWatchdog();
			actionsRef.current.setIsPaused(false);
		};
		const onSeeked = () => {
			detach(() => actionsRef.current.syncPlaybackProgress(true));
		};

		const onTimeUpdate = () => {
			armBufferingWatchdog();
			const position = video.currentTime;
			// Counters reset only after real progress past the error anchor —
			// a bare timeupdate between repeated errors must not forgive them.
			hlsRecoveryStateRef.current = applyRecoveryProgress(hlsRecoveryStateRef.current, position);
			if (hasRecoveryProgress(nativeErrorPositionRef.current, position)) {
				nativeRecoveryAttemptsRef.current = 0;
				nativeErrorPositionRef.current = null;
			}
			actionsRef.current.updatePlaybackTime(position);
			actionsRef.current.refreshBufferedRanges();
		};

		// "progress" fires as the browser downloads more data — ideal for buffer bar
		const onProgress = () => {
			armBufferingWatchdog();
			actionsRef.current.refreshBufferedRanges();
		};

		const onError = () => {
			clearBufferingWatchdog();
			// Native HLS (Safari) has no hls.js recovery layer — retry the playlist
			// source a bounded number of times, preserving position and play intent;
			// a persistently bad session escalates like a fatal hls.js error.
			if (actionsRef.current.hlsRef.current) {
				actionsRef.current.setPlayerError(true);

				return;
			}

			nativeErrorPositionRef.current = video.currentTime;
			if (nativeRecoveryAttemptsRef.current < 2) {
				nativeRecoveryAttemptsRef.current += 1;
				// Re-fetch the same playlist source. The controller's existing reload
				// machinery does the rest: onCanPlay → restorePlaybackPosition()
				// seeks back to the tracked playhead, and the wasPlaying flag auto-
				// resumes only if the error interrupted active playback.
				wasPlayingBeforeReloadRef.current = !video.paused;
				video.load();

				return;
			}

			detach(() => actionsRef.current.reconnectAfterSessionExpiry());
		};
		const onEnded = () => {
			clearBufferingWatchdog();
			actionsRef.current.onMediaEnd();
		};

		const onVolumeChange = () => {
			if (video.volume === 1 && (actionsRef.current.volumeStateRef.current.volume > 1 || isAudioPipelineActive(video))) {
				// Native video.volume is pegged at 1.0 while the Web Audio pipeline owns
				// loudness (boost above 100% or an active equalizer), so it is not user input.
			} else {
				actionsRef.current.setVolume(video.volume);
			}

			actionsRef.current.setMuted(video.muted);
		};

		const onRateChange = () => actionsRef.current.setPlaybackRate(video.playbackRate);

		video.addEventListener("canplay", onCanPlay);
		video.addEventListener("playing", onPlaying);
		video.addEventListener("waiting", onWaiting);
		video.addEventListener("stalled", onStalled);
		video.addEventListener("pause", onPause);
		video.addEventListener("play", onPlay);
		video.addEventListener("seeked", onSeeked);
		video.addEventListener("timeupdate", onTimeUpdate);
		video.addEventListener("progress", onProgress);
		video.addEventListener("error", onError);
		video.addEventListener("ended", onEnded);
		video.addEventListener("volumechange", onVolumeChange);
		video.addEventListener("ratechange", onRateChange);

		return () => {
			clearBufferingWatchdog();
			video.removeEventListener("canplay", onCanPlay);
			video.removeEventListener("playing", onPlaying);
			video.removeEventListener("waiting", onWaiting);
			video.removeEventListener("stalled", onStalled);
			video.removeEventListener("pause", onPause);
			video.removeEventListener("play", onPlay);
			video.removeEventListener("seeked", onSeeked);
			video.removeEventListener("timeupdate", onTimeUpdate);
			video.removeEventListener("progress", onProgress);
			video.removeEventListener("error", onError);
			video.removeEventListener("ended", onEnded);
			video.removeEventListener("volumechange", onVolumeChange);
			video.removeEventListener("ratechange", onRateChange);
		};
	}, [actionsRef, hlsRecoveryStateRef, wasPlayingBeforeReloadRef]);
}

const CONTROLS_HIDE_DELAY_MS = 3000;

type VisibilityTimerRef = RefObject<ReturnType<typeof setTimeout> | null>;

function clearVisibilityTimer(timerRef: VisibilityTimerRef): void {
	const timer = timerRef.current;
	if (timer === null) return;

	timerRef.current = null;
	clearTimeout(timer);
}

function armVisibilityTimer(
	timerRef: VisibilityTimerRef,
	controlsVisibleRef: RefObject<boolean>,
	holdOpenRef: RefObject<boolean>,
	pinnedRef: RefObject<boolean>,
	setControlsVisible: (visible: boolean) => void,
	delay: number,
): void {
	clearVisibilityTimer(timerRef);
	if (holdOpenRef.current || pinnedRef.current || !controlsVisibleRef.current) return;

	timerRef.current = setTimeout(() => {
		timerRef.current = null;
		if (pinnedRef.current) return;

		controlsVisibleRef.current = false;
		setControlsVisible(false);
	}, delay);
}

/**
 * Controls auto-hide. The hide timer is derived from state, not armed by the handlers:
 * a handler reads the `isPaused` of the render it ran in, so a click that resumed
 * playback armed no timer and left the overlay up until the next mouse move.
 */
export function useControlsVisibility(isPaused: boolean, shortcutsOpen: boolean, diagnosticsOpen: boolean) {
	const [controlsVisible, setControlsVisible] = useState(false);
	const [wasPaused, setWasPaused] = useState(isPaused);
	const controlsVisibleRef = useRef(controlsVisible);
	const pinnedRef = useRef(false);
	const holdOpenRef = useRef(false);
	const hideAtRef = useRef<number | null>(null);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const lastControlsActivityAtRef = useRef(0);

	// Playback starting or resuming shows the controls for one cooldown, then they hide on their own.
	if (wasPaused !== isPaused) {
		setWasPaused(isPaused);
		if (!isPaused) {
			setControlsVisible(true);
		}
	}

	const holdOpen = isPaused || shortcutsOpen || diagnosticsOpen;

	useEffect(() => {
		controlsVisibleRef.current = controlsVisible;
	}, [controlsVisible]);

	useEffect(() => {
		if (!isPaused) {
			pinnedRef.current = false;
			hideAtRef.current = null;
		}
	}, [isPaused]);

	useEffect(() => {
		holdOpenRef.current = holdOpen;
		if (!controlsVisible || holdOpen || pinnedRef.current) {
			clearVisibilityTimer(timerRef);

			return noopCleanup;
		}

		const delay = hideAtRef.current === null ? CONTROLS_HIDE_DELAY_MS : Math.max(0, hideAtRef.current - Date.now());
		armVisibilityTimer(timerRef, controlsVisibleRef, holdOpenRef, pinnedRef, setControlsVisible, delay);

		return () => clearVisibilityTimer(timerRef);
	}, [controlsVisible, holdOpen]);

	const effectiveControlsVisible = controlsVisible || isPaused || shortcutsOpen || diagnosticsOpen;

	const showControls = () => {
		pinnedRef.current = false;
		hideAtRef.current = Date.now() + CONTROLS_HIDE_DELAY_MS;
		if (!controlsVisibleRef.current) {
			controlsVisibleRef.current = true;
			setControlsVisible(true);
		}

		armVisibilityTimer(timerRef, controlsVisibleRef, holdOpenRef, pinnedRef, setControlsVisible, CONTROLS_HIDE_DELAY_MS);
	};

	// A paused player keeps its controls through `effectiveControlsVisible`, so this can be unconditional.
	const hideControls = () => {
		pinnedRef.current = false;
		clearVisibilityTimer(timerRef);
		if (controlsVisibleRef.current) {
			controlsVisibleRef.current = false;
			setControlsVisible(false);
		}
	};

	const keepControlsVisible = () => {
		pinnedRef.current = true;
		clearVisibilityTimer(timerRef);
	};

	const forceHide = hideControls;

	// Pointer-move fires 100+ times/s; re-arming the hide timer on every event is
	// pure churn. Throttle the timer reset while keeping the first move instant.
	const handleSurfaceMouseMove = () => {
		const now = Date.now();
		if (now - lastControlsActivityAtRef.current < 200) return;

		lastControlsActivityAtRef.current = now;
		showControls();
	};

	return { forceHide, effectiveControlsVisible, showControls, hideControls, keepControlsVisible, handleSurfaceMouseMove };
}

/** Clears the hide timer on blur / tab hide; registered where the previous effect lived. */
export function useForceHideControls(forceHide: () => void) {
	useEffect(() => {
		const onHidden = () => forceHide();

		window.addEventListener("blur", onHidden);
		document.addEventListener("visibilitychange", onHidden);

		return () => {
			window.removeEventListener("blur", onHidden);
			document.removeEventListener("visibilitychange", onHidden);
		};
	}, [forceHide]);
}

/** Touch tap and mouse click/double-click handling for the player surface. */
export function useSurfaceGestures({
	actionsRef,
	effectiveControlsVisible,
	showControls,
	hideControls,
}: {
	actionsRef: RefObject<PlayerActionsValue>;
	effectiveControlsVisible: boolean;
	showControls: () => void;
	hideControls: () => void;
}) {
	const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
		};
	}, []);

	const lastTouchTsRef = useRef(0);

	const touchGestures = usePlayerTouchGestures({
		onSingleTap: () => {
			if (effectiveControlsVisible) {
				hideControls();
			} else {
				showControls();
			}
		},
	});

	const handleSurfacePointerUp = (event: React.PointerEvent) => {
		if (event.pointerType !== "touch") return;

		lastTouchTsRef.current = performance.now();
		touchGestures.onPointerUp(event);
	};

	const handleSurfaceClick = () => {
		// The touch tap was already handled in pointerUp — the click derives from it.
		if (performance.now() - lastTouchTsRef.current < 500) return;

		if (clickTimerRef.current) {
			clearTimeout(clickTimerRef.current);
			clickTimerRef.current = null;

			return;
		}

		// Decide play/pause at click time: a pause from another input (keyboard,
		// media keys, remote) landing inside the 200 ms double-click window must
		// not be inverted by re-reading video.paused when the timer fires.
		const video = actionsRef.current.videoRef.current;
		if (!video) return;

		const playAfterToggle = video.paused;
		clickTimerRef.current = setTimeout(() => {
			clickTimerRef.current = null;
			if (playAfterToggle) detach(() => video.play());
			else video.pause();
			actionsRef.current.setUserPlayIntent(playAfterToggle);
			showControls();
		}, 200);
	};

	const handleSurfaceDoubleClick = () => {
		if (clickTimerRef.current) {
			clearTimeout(clickTimerRef.current);
			clickTimerRef.current = null;
		}

		toggleFullscreen(actionsRef.current.videoRef.current);
	};

	return {
		surface: { onClick: handleSurfaceClick, onDoubleClick: handleSurfaceDoubleClick, onPointerUp: handleSurfacePointerUp },
		touchGestures,
	};
}

/** Portal target for Base UI: the state setter doubles as a stable callback ref. */
export function usePortalContainer() {
	const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

	return [portalContainer, setPortalContainer] as const;
}
