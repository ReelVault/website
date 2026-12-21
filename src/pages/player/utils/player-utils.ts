import { ERROR_CODES } from "@reelvault/sdk/common/errors.constants";

import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { translateCode } from "@/utils/translate-error";

/**
 * Toast text for a playback session the server ended. An administrator stop
 * uses the player's own wording (both the realtime reason and the HTTP
 * `stream.session_terminated` code map to the same message); other known
 * server reason codes translate, and an unknown or free-text reason falls back
 * instead of surfacing server text.
 */
export function sessionTerminatedMessage(reason?: string): string {
	if (!reason || reason === "admin.terminated" || reason === ERROR_CODES.streamSessionTerminated || reason === ERROR_CODES.forbidden) {
		return m.player_stopped_by_server_admin();
	}

	return translateCode(reason, m.player_stopped_by_server_admin());
}

/**
 * Format seconds into mm:ss or hh:mm:ss string.
 * If totalDuration is provided, hours are shown when the duration warrants it.
 */
export function formatTime(time: number, totalDuration?: number): string {
	const totalSeconds = Math.max(0, Math.floor(time));
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	const hasHours = totalDuration !== undefined ? totalDuration >= 3600 || hours > 0 : hours > 0;

	if (hasHours) {
		return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
	}

	return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

/**
 * Toggle play/pause on a video element.
 * Returns the resulting play intent (true = playing requested, false = paused).
 */
export function togglePlayPause(video: HTMLVideoElement): boolean {
	if (video.paused) {
		detach(() => video.play());

		return true;
	}

	video.pause();

	return false;
}

/** iPhone Safari exposes a proprietary native-video fullscreen entry point. */
interface WebkitVideoElement extends HTMLVideoElement {
	webkitEnterFullscreen?: () => void;
}

function isWebkitVideo(video: HTMLVideoElement): video is WebkitVideoElement {
	return "webkitEnterFullscreen" in video;
}

/** Toggle fullscreen, falling back to native video fullscreen on iPhone Safari. */
export function toggleFullscreen(video?: HTMLVideoElement | null): void {
	if (document.fullscreenElement) {
		detach(() => document.exitFullscreen());

		return;
	}

	// iPhone Safari doesn't expose Element.requestFullscreen for video — use the
	// WebKit proprietary native-video fullscreen instead.
	if (!document.fullscreenEnabled && video && isWebkitVideo(video) && typeof video.webkitEnterFullscreen === "function") {
		video.webkitEnterFullscreen();

		return;
	}

	detach(() => document.documentElement.requestFullscreen());
}

/** Whether the browser exposes the standard Picture-in-Picture API. */
export function supportsPictureInPicture(): boolean {
	return (
		typeof document !== "undefined" &&
		typeof HTMLVideoElement !== "undefined" &&
		document.pictureInPictureEnabled &&
		typeof HTMLVideoElement.prototype.requestPictureInPicture === "function"
	);
}

/** Toggle picture-in-picture on a video element when the browser supports it. */
export function togglePiP(video: HTMLVideoElement): void {
	if (document.pictureInPictureElement) {
		detach(() => document.exitPictureInPicture());
	} else if (supportsPictureInPicture() && typeof video.requestPictureInPicture === "function") {
		detach(() => video.requestPictureInPicture());
	}
}

/** Check if the browser has buffered data at a given local offset. */
export function hasBufferAt(video: HTMLVideoElement, position: number): boolean {
	const buf = video.buffered;
	for (let i = 0; i < buf.length; i++) {
		if (position >= buf.start(i) - 0.5 && position < buf.end(i)) {
			return true;
		}
	}

	return false;
}

/** Snapshot of browser-reported buffered ranges, in absolute playback time. */
export interface BufferedRange {
	startTime: number;
	endTime: number;
}

/** Check if a given time position falls inside any of the provided ranges. */
export function isPositionInRanges(position: number, ranges: BufferedRange[], tolerance = 0.5): boolean {
	for (const range of ranges) {
		if (position >= range.startTime - tolerance && position <= range.endTime + tolerance) {
			return true;
		}
	}

	return false;
}

/** Check if seeking to targetPosition is safe (already buffered in browser or transcoded on server). */
export function isSafeSeek(
	targetPosition: number,
	streamStartTime: number,
	video: HTMLVideoElement | null,
	transcodedRanges: BufferedRange[],
): boolean {
	const targetLocalOffset = video ? targetPosition - streamStartTime : -1;
	if (video && targetLocalOffset >= 0 && hasBufferAt(video, targetLocalOffset)) {
		return true;
	}

	return isPositionInRanges(targetPosition, transcodedRanges);
}

/** Human label for a media-file version: custom edition, quality tag, or "Release N". */
export function getVersionLabel(edition: string | null | undefined, qualityTag: string | null | undefined, index: number): string {
	const trimmedEdition = edition?.trim();
	if (trimmedEdition !== undefined && trimmedEdition.length > 0) return trimmedEdition;

	return qualityTag ? m.web_episode_version_version({ qualityTag }) : m.web_episode_release_number({ number: index + 1 });
}
