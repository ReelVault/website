import type { SmartPlaySuggestion } from "@reelvault/sdk";
import { useEffect, useRef } from "react";

import { detach, noopCleanup } from "@/lib/detach";

import type { CurrentEpisodeInfo } from "../utils/player.types";

interface UsePlayerMediaSessionProps {
	videoRef: React.RefObject<HTMLVideoElement | null>;
	userPlayIntentRef: React.RefObject<boolean>;
	title: string;
	currentEpisode: CurrentEpisodeInfo | null;
	nextEpisode: SmartPlaySuggestion | null;
	duration: number;
	currentTime: number;
	playbackRate: number;
	isPaused: boolean;
	seek: (position: number) => Promise<void>;
	getAbsoluteTime: (videoCurrentTime: number) => number;
	playNextEpisode: () => void;
}

export function usePlayerMediaSession({
	videoRef,
	userPlayIntentRef,
	title,
	currentEpisode,
	nextEpisode,
	duration,
	currentTime,
	playbackRate,
	isPaused,
	seek,
	getAbsoluteTime,
	playNextEpisode,
}: UsePlayerMediaSessionProps) {
	const callbacksRef = useRef({
		videoRef,
		userPlayIntentRef,
		seek,
		getAbsoluteTime,
		playNextEpisode,
		nextEpisode,
	});

	useEffect(() => {
		callbacksRef.current = {
			videoRef,
			userPlayIntentRef,
			seek,
			getAbsoluteTime,
			playNextEpisode,
			nextEpisode,
		};
	});

	// 1. Metadata setup
	useEffect(() => {
		if (typeof window === "undefined" || !("mediaSession" in navigator)) return;

		const epTitle = currentEpisode?.title;
		const seasonEp = currentEpisode ? `S${currentEpisode.seasonNumber}:E${currentEpisode.episodeNumber}` : undefined;

		const displayTitle = epTitle ? `${seasonEp ? `${seasonEp} - ` : ""}${epTitle}` : title;
		const displayArtist = epTitle ? title : "ReelVault";

		try {
			navigator.mediaSession.metadata = new MediaMetadata({
				title: displayTitle,
				artist: displayArtist,
				album: seasonEp ?? "ReelVault",
			});
		} catch (error) {
			console.warn("Failed to set MediaSession metadata:", error);
		}
	}, [title, currentEpisode]);

	// 2. Playback state setup
	useEffect(() => {
		if (typeof window === "undefined" || !("mediaSession" in navigator)) return;

		try {
			navigator.mediaSession.playbackState = isPaused ? "paused" : "playing";
		} catch {
			// ignore
		}
	}, [isPaused]);

	// 3. Position state setup — the playhead updates several times per second,
	// while the OS media panel does not need more than one refresh per second.
	const lastPositionUpdateRef = useRef(0);
	useEffect(() => {
		if (typeof window === "undefined" || !("mediaSession" in navigator)) return;

		if (typeof navigator.mediaSession.setPositionState !== "function") return;

		const now = performance.now();
		// While paused, a seek is the only position change; do not throttle it.
		if (!isPaused && now - lastPositionUpdateRef.current < 1000) return;
		lastPositionUpdateRef.current = now;

		if (duration > 0 && Number.isFinite(duration) && Number.isFinite(currentTime)) {
			try {
				navigator.mediaSession.setPositionState({
					duration: Math.max(0, duration),
					playbackRate: Math.max(0.1, playbackRate),
					position: Math.max(0, Math.min(currentTime, duration)),
				});
			} catch {
				// Out of range or invalid state
			}
		}
	}, [duration, currentTime, playbackRate, isPaused]);

	// 4. Action handlers setup
	useEffect(() => {
		if (typeof window === "undefined" || !("mediaSession" in navigator)) return noopCleanup;

		const setActionHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
			try {
				navigator.mediaSession.setActionHandler(action, handler);
			} catch {
				// Action might not be supported on this browser
			}
		};

		setActionHandler("play", () => {
			const video = callbacksRef.current.videoRef.current;
			if (!video) return;

			callbacksRef.current.userPlayIntentRef.current = true;
			detach(() => video.play());
		});

		setActionHandler("pause", () => {
			callbacksRef.current.userPlayIntentRef.current = false;
			callbacksRef.current.videoRef.current?.pause();
		});

		setActionHandler("seekbackward", (details) => {
			const delta = details.seekOffset ?? 10;
			const video = callbacksRef.current.videoRef.current;
			if (!video) return;

			const current = callbacksRef.current.getAbsoluteTime(video.currentTime);
			detach(() => callbacksRef.current.seek(Math.max(0, current - delta)));
		});

		setActionHandler("seekforward", (details) => {
			const delta = details.seekOffset ?? 10;
			const video = callbacksRef.current.videoRef.current;
			if (!video) return;

			const current = callbacksRef.current.getAbsoluteTime(video.currentTime);
			detach(() => callbacksRef.current.seek(current + delta));
		});

		setActionHandler("seekto", (details) => {
			if (details.seekTime !== undefined && Number.isFinite(details.seekTime)) {
				const target = details.seekTime;
				detach(() => callbacksRef.current.seek(target));
			}
		});

		setActionHandler("nexttrack", () => {
			if (callbacksRef.current.nextEpisode) {
				callbacksRef.current.playNextEpisode();
			}
		});

		setActionHandler("previoustrack", () => {
			detach(() => callbacksRef.current.seek(0));
		});

		return () => {
			const actions: MediaSessionAction[] = ["play", "pause", "seekbackward", "seekforward", "seekto", "nexttrack", "previoustrack"];
			for (const act of actions) {
				setActionHandler(act, null);
			}

			if (typeof window !== "undefined" && "mediaSession" in navigator) {
				try {
					navigator.mediaSession.metadata = null;
					navigator.mediaSession.playbackState = "none";
				} catch {
					// ignore
				}
			}
		};
	}, []);
}
