import type { CastUrlResponse } from "@reelvault/sdk/common";
import { type RefObject, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { reelvault } from "@/client/client";
import { detach, noopCleanup } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";
import type { PlayerActionsValue, PlayerCastPhase, PlayerCastValue } from "../player-context";
import {
	endCastSession,
	ensureCastSender,
	getCastSenderSnapshot,
	getCurrentCastSession,
	getRemoteCast,
	requestCastSession,
	subscribeCastSender,
	toLoadRequest,
} from "../utils/cast-sender";
import { buildCastLoadSpec, isCastDeviceAvailable, toPlaylistTime } from "../utils/player-cast";
import type { PlayerTimeStore } from "../utils/player-time-store";

interface PlayerCastInput {
	enabled: boolean;
	sessionId: string;
	title: string;
	videoRef: RefObject<HTMLVideoElement | null>;
	actions: PlayerActionsValue;
	timeStore: PlayerTimeStore;
}

function togglePlayback(): void {
	getRemoteCast()?.controller.playOrPause();
}

/**
 * Casting state machine for the player. The TV plays the same HLS session, so
 * while casting the controller's time and paused state mirror the receiver. That
 * keeps heartbeat and progress saves on the remote position without touching
 * their timers. Local transport is held: the video element stays paused.
 */
export function usePlayerCastController(input: PlayerCastInput): PlayerCastValue {
	const sender = useSyncExternalStore(subscribeCastSender, getCastSenderSnapshot);
	const [phase, setPhaseState] = useState<PlayerCastPhase>("idle");
	// The listeners below are attached once per sender, so they read the latest
	// input and phase through refs instead of closing over one render.
	const phaseRef = useRef<PlayerCastPhase>("idle");
	const inputRef = useRef(input);
	const { enabled } = input;
	const ready = sender.status === "ready";

	useEffect(() => {
		inputRef.current = input;
	});

	useEffect(() => {
		if (enabled) detach(ensureCastSender());
	}, [enabled]);

	const setPhase = (next: PlayerCastPhase) => {
		phaseRef.current = next;
		setPhaseState(next);
	};
	// Read through a call so the start guards below always see the live phase,
	// including after awaits where a narrowed literal type would go stale.
	const isStartingCast = (): boolean => phaseRef.current === "starting";

	// Restores the local player after the TV session ends (stopped here, on the
	// device, or by the receiver). The local video stays paused at the remote
	// position; playback resumes only when the viewer presses play.
	const finishCasting = () => {
		if (phaseRef.current === "idle") return;

		const { videoRef, actions, timeStore } = inputRef.current;
		const remoteTime = timeStore.getSnapshot().currentTime;
		setPhase("idle");
		videoRef.current?.pause();
		actions.setIsPaused(true);
		detach(actions.seek(remoteTime));
	};

	const startCasting = async () => {
		const { sessionId, title, videoRef, actions } = inputRef.current;
		const session = getCurrentCastSession();
		const video = videoRef.current;
		if (!(session && video)) return;

		setPhase("starting");
		// The local element stops before the TV starts, so the two never play together.
		video.pause();
		actions.setUserPlayIntent(false);
		const startTime = video.currentTime;
		await actions.syncPlaybackProgress(true);

		// A stop during the awaits above already reset the phase (finishCasting
		// or a disconnect): do not go on to play on the TV for a viewer who
		// cancelled, and do not toast for an attempt they abandoned.
		if (!isStartingCast()) return;

		let castLink: CastUrlResponse;
		try {
			castLink = await reelvault.playbackSessions.createCastUrl(sessionId);
		} catch (error) {
			if (!isStartingCast()) return;

			setPhase("idle");
			toastError(m.player_cast_start_failed(), error, m.player_cast_start_failed_description());

			return;
		}

		if (!isStartingCast()) return;

		let loadFailed: boolean;
		try {
			const spec = buildCastLoadSpec({ contentUrl: castLink.url, title, startTime });
			loadFailed = Boolean(await session.loadMedia(toLoadRequest(spec)));
		} catch {
			loadFailed = true;
		}

		// The TV may have disconnected while the media loaded; finishCasting already reset the phase.
		if (!isStartingCast()) return;

		if (loadFailed) {
			setPhase("idle");
			toastError(m.player_cast_start_failed(), undefined, m.player_cast_start_failed_description());

			return;
		}

		setPhase("casting");
	};

	const requestCast = () => {
		if (phaseRef.current !== "idle") return;

		detach(async () => {
			if (!getCurrentCastSession()) {
				const code = await requestCastSession();
				// The viewer dismissing the device picker is not an error.
				if (code === "cancel") return;

				if (code) {
					toastError(m.player_cast_connect_failed(), undefined, m.player_cast_connect_failed_description());

					return;
				}
			}

			await startCasting();
		});
	};

	const stopCasting = () => {
		endCastSession();
		finishCasting();
	};

	const seekRemote = (absoluteTime: number) => {
		const remote = getRemoteCast();
		if (!remote) return;

		const { actions } = inputRef.current;
		const playlistTime = toPlaylistTime(absoluteTime, actions.getAbsoluteTime(0));
		remote.player.currentTime = playlistTime;
		remote.controller.seek();
		actions.updatePlaybackTime(playlistTime);
	};

	const handleRemoteDisconnect = useEffectEvent(() => finishCasting());

	// Mirror the receiver into the controller. The events fire about once a second
	// while the TV plays; they only write the external time store and paused state.
	useEffect(() => {
		const remote = ready ? getRemoteCast() : null;
		if (!remote) return noopCleanup;

		const { player, controller } = remote;
		const { framework } = window.cast;
		const onConnectedChanged = () => {
			if (!player.isConnected) handleRemoteDisconnect();
		};
		const onPausedChanged = () => {
			if (phaseRef.current === "casting") inputRef.current.actions.setIsPaused(player.isPaused);
		};
		const onCurrentTimeChanged = () => {
			if (phaseRef.current === "casting") inputRef.current.actions.updatePlaybackTime(player.currentTime);
		};

		controller.addEventListener(framework.RemotePlayerEventType.IS_CONNECTED_CHANGED, onConnectedChanged);
		controller.addEventListener(framework.RemotePlayerEventType.IS_PAUSED_CHANGED, onPausedChanged);
		controller.addEventListener(framework.RemotePlayerEventType.CURRENT_TIME_CHANGED, onCurrentTimeChanged);

		return () => {
			controller.removeEventListener(framework.RemotePlayerEventType.IS_CONNECTED_CHANGED, onConnectedChanged);
			controller.removeEventListener(framework.RemotePlayerEventType.IS_PAUSED_CHANGED, onPausedChanged);
			controller.removeEventListener(framework.RemotePlayerEventType.CURRENT_TIME_CHANGED, onCurrentTimeChanged);
		};
	}, [ready]);

	// A play request on the local element (keyboard, lock screen, another device)
	// goes to the TV instead: the element is paused again, and the TV starts only if it is paused.
	useEffect(() => {
		if (phase === "idle") return noopCleanup;

		const video = inputRef.current.videoRef.current;
		if (!video) return noopCleanup;

		const holdLocalPlayback = () => {
			video.pause();
			const remote = getRemoteCast();
			if (remote?.player.isPaused) remote.controller.playOrPause();
		};

		video.addEventListener("play", holdLocalPlayback);

		return () => {
			video.removeEventListener("play", holdLocalPlayback);
		};
	}, [phase]);

	// Leaving the player ends the cast: the receiver would otherwise keep a stream
	// whose playback session has stopped sending heartbeats.
	useEffect(
		() => () => {
			if (phaseRef.current === "idle") return;

			phaseRef.current = "idle";
			endCastSession();
		},
		[],
	);

	return {
		isAvailable: ready && isCastDeviceAvailable(sender.castState),
		phase,
		deviceName: sender.deviceName,
		requestCast,
		stopCasting,
		togglePlayback,
		seekRemote,
	};
}
