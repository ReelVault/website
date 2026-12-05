/** Content type of the cast stream: the HLS playlist the server serves for a cast link. */
export const CAST_CONTENT_TYPE = "application/x-mpegURL";

/**
 * Everything a cast receiver needs to load the stream. Enum fields hold the SDK
 * key names; the sender resolves them against the loaded SDK at runtime.
 */
export interface CastLoadSpec {
	contentUrl: string;
	contentType: string;
	streamType: keyof typeof chrome.cast.media.StreamType;
	hlsSegmentFormat: keyof typeof chrome.cast.media.HlsSegmentFormat;
	hlsVideoSegmentFormat: keyof typeof chrome.cast.media.HlsVideoSegmentFormat;
	title: string;
	currentTime: number;
	autoplay: boolean;
}

export function buildCastLoadSpec({
	contentUrl,
	title,
	startTime,
}: {
	contentUrl: string;
	title: string;
	startTime: number;
}): CastLoadSpec {
	return {
		contentUrl,
		contentType: CAST_CONTENT_TYPE,
		streamType: "BUFFERED",
		hlsSegmentFormat: "FMP4",
		hlsVideoSegmentFormat: "FMP4",
		title,
		currentTime: Number.isFinite(startTime) ? Math.max(0, startTime) : 0,
		autoplay: true,
	};
}

/** The button needs the server's capability and a secure context: the Cast sender only runs on HTTPS or localhost. */
export function isCastEnabled(capability: boolean | undefined, isSecureContext: boolean): boolean {
	return capability === true && isSecureContext;
}

/** Any Cast state other than "no devices" means a device can be reached. */
export function isCastDeviceAvailable(castState: string | null): boolean {
	return castState !== null && castState !== "NO_DEVICES_AVAILABLE";
}

/**
 * The local video and the cast receiver both play the same playlist, so both
 * use playlist time. The controller's absolute time is the stream start plus it.
 */
export function toPlaylistTime(absoluteTime: number, streamStartTime: number): number {
	return Math.max(0, absoluteTime - streamStartTime);
}
