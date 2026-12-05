// Minimal ambient types for the Google Cast sender framework (cast_sender.js).
// The script is injected at runtime from gstatic, so these globals do not exist
// at build time. Only the surface the player uses is declared. Enum values for
// the framework match the SDK; the chrome.cast media enums are read by key at
// runtime, so their declared values are informational.

declare namespace chrome.cast {
	/** The SDK reports failures as a code string; only "cancel" is compared. */
	type ErrorCode = string;

	enum AutoJoinPolicy {
		TAB_AND_ORIGIN_SCOPED = "tab_and_origin_scoped",
		ORIGIN_SCOPED = "origin_scoped",
		PAGE_SCOPED = "page_scoped",
	}

	interface Receiver {
		friendlyName: string;
	}

	namespace media {
		const DEFAULT_MEDIA_RECEIVER_APP_ID: string;

		enum StreamType {
			BUFFERED = "BUFFERED",
			LIVE = "LIVE",
			OTHER = "OTHER",
		}

		enum HlsSegmentFormat {
			TS = "TS",
			FMP4 = "FMP4",
		}

		enum HlsVideoSegmentFormat {
			NONE = "NONE",
			TS = "TS",
			FMP4 = "FMP4",
		}

		class GenericMediaMetadata {
			title: string;
		}

		class MediaInfo {
			/** The media URL for HLS content. */
			constructor(contentId: string, contentType: string);
			streamType: StreamType;
			hlsSegmentFormat?: HlsSegmentFormat;
			hlsVideoSegmentFormat?: HlsVideoSegmentFormat;
			metadata?: GenericMediaMetadata;
		}

		class LoadRequest {
			constructor(media: MediaInfo);
			currentTime: number;
			autoplay: boolean;
		}
	}
}

declare namespace cast.framework {
	enum CastState {
		NO_DEVICES_AVAILABLE = "NO_DEVICES_AVAILABLE",
		NOT_CONNECTED = "NOT_CONNECTED",
		CONNECTING = "CONNECTING",
		CONNECTED = "CONNECTED",
	}

	enum CastContextEventType {
		CAST_STATE_CHANGED = "caststatechanged",
	}

	enum RemotePlayerEventType {
		IS_CONNECTED_CHANGED = "isConnectedChanged",
		CURRENT_TIME_CHANGED = "currentTimeChanged",
		IS_PAUSED_CHANGED = "isPausedChanged",
	}

	interface CastOptions {
		autoJoinPolicy: chrome.cast.AutoJoinPolicy;
		receiverApplicationId?: string;
	}

	interface CastStateEventData {
		castState: CastState;
	}

	interface RemotePlayerChangedEvent {
		field: string;
		value: unknown;
	}

	class CastSession {
		getCastDevice(): chrome.cast.Receiver;
		loadMedia(request: chrome.cast.media.LoadRequest): Promise<chrome.cast.ErrorCode | undefined>;
	}

	class CastContext {
		static getInstance(): CastContext;
		setOptions(options: CastOptions): void;
		getCastState(): CastState;
		requestSession(): Promise<chrome.cast.ErrorCode | undefined>;
		getCurrentSession(): CastSession | null;
		endCurrentSession(stopCasting: boolean): void;
		addEventListener(type: CastContextEventType.CAST_STATE_CHANGED, handler: (event: CastStateEventData) => void): void;
	}

	class RemotePlayer {
		isConnected: boolean;
		isPaused: boolean;
		currentTime: number;
	}

	class RemotePlayerController {
		constructor(player: RemotePlayer);
		playOrPause(): void;
		seek(): void;
		addEventListener(type: RemotePlayerEventType, handler: (event: RemotePlayerChangedEvent) => void): void;
		removeEventListener(type: RemotePlayerEventType, handler: (event: RemotePlayerChangedEvent) => void): void;
	}
}

interface Window {
	/** Set by the Cast sender script once it has loaded. */
	cast: typeof cast;
	chrome: typeof chrome;
	__onGCastApiAvailable?: (isAvailable: boolean, reason?: string) => void;
}
