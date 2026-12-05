import type { CastLoadSpec } from "./player-cast";

/**
 * Google Cast sender, loaded on first use from gstatic (the server CSP allows it
 * while casting is on). The SDK attaches itself to `window` (`window.cast`,
 * `window.chrome.cast`) only after the script has run, so it is read through
 * `window` at call time and never at import time.
 */

export const CAST_SENDER_SCRIPT_URL = "https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1";
const CAST_SCRIPT_TIMEOUT_MS = 15_000;

export type CastSenderStatus = "idle" | "loading" | "ready" | "unavailable";

export interface CastSenderSnapshot {
	status: CastSenderStatus;
	castState: cast.framework.CastState | null;
	deviceName: string | null;
}

interface RemoteCast {
	player: cast.framework.RemotePlayer;
	controller: cast.framework.RemotePlayerController;
}

let snapshot: CastSenderSnapshot = { status: "idle", castState: null, deviceName: null };
const listeners = new Set<() => void>();

let castContext: cast.framework.CastContext | null = null;
let remoteCast: RemoteCast | null = null;
let initialization: Promise<void> | null = null;

function patchSnapshot(next: Partial<CastSenderSnapshot>): void {
	snapshot = { ...snapshot, ...next };
	for (const listener of listeners) listener();
}

export function subscribeCastSender(listener: () => void): () => void {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}

export function getCastSenderSnapshot(): CastSenderSnapshot {
	return snapshot;
}

function loadCastFramework(): Promise<boolean> {
	return new Promise((resolve) => {
		const timer = window.setTimeout(() => resolve(false), CAST_SCRIPT_TIMEOUT_MS);
		// The script calls this once the framework is ready, or with false when the
		// browser cannot cast (for example Firefox).
		window.__onGCastApiAvailable = (isAvailable) => {
			window.clearTimeout(timer);
			resolve(isAvailable);
		};

		const script = document.createElement("script");
		script.src = CAST_SENDER_SCRIPT_URL;
		script.async = true;
		script.addEventListener("error", () => {
			window.clearTimeout(timer);
			resolve(false);
		});
		document.head.append(script);
	});
}

function deviceNameOf(context: cast.framework.CastContext): string | null {
	return context.getCurrentSession()?.getCastDevice().friendlyName ?? null;
}

async function initialize(): Promise<void> {
	patchSnapshot({ status: "loading" });

	try {
		const available = await loadCastFramework();
		if (!available) {
			patchSnapshot({ status: "unavailable" });

			return;
		}

		const { framework } = window.cast;
		const context = framework.CastContext.getInstance();
		context.setOptions({
			receiverApplicationId: window.chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
			autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
		});
		context.addEventListener(framework.CastContextEventType.CAST_STATE_CHANGED, (event) => {
			patchSnapshot({ castState: event.castState });
		});

		const player = new framework.RemotePlayer();
		const controller = new framework.RemotePlayerController(player);
		controller.addEventListener(framework.RemotePlayerEventType.IS_CONNECTED_CHANGED, () => {
			patchSnapshot({ deviceName: player.isConnected ? deviceNameOf(context) : null });
		});

		castContext = context;
		remoteCast = { player, controller };
		patchSnapshot({
			status: "ready",
			castState: context.getCastState(),
			deviceName: player.isConnected ? deviceNameOf(context) : null,
		});
	} catch (error) {
		console.error("Failed to initialize Google Cast", error);
		patchSnapshot({ status: "unavailable" });
	}
}

/** Loads and initializes the sender once. Never rejects: failures leave the status "unavailable". */
export function ensureCastSender(): Promise<void> {
	initialization ??= initialize();

	return initialization;
}

/** Opens the device picker. Resolves with a code only on failure; "cancel" means the viewer dismissed it. */
export function requestCastSession(): Promise<chrome.cast.ErrorCode | undefined> {
	if (!castContext) return Promise.resolve("api_not_initialized");

	return castContext.requestSession();
}

export function getCurrentCastSession(): cast.framework.CastSession | null {
	return castContext?.getCurrentSession() ?? null;
}

export function getRemoteCast(): RemoteCast | null {
	return remoteCast;
}

export function endCastSession(): void {
	castContext?.endCurrentSession(true);
}

/** Maps the server-built spec onto the SDK's request objects. */
export function toLoadRequest(spec: CastLoadSpec): chrome.cast.media.LoadRequest {
	const { media: mediaApi } = window.chrome.cast;
	const media = new mediaApi.MediaInfo(spec.contentUrl, spec.contentType);
	media.streamType = mediaApi.StreamType[spec.streamType];
	media.hlsSegmentFormat = mediaApi.HlsSegmentFormat[spec.hlsSegmentFormat];
	media.hlsVideoSegmentFormat = mediaApi.HlsVideoSegmentFormat[spec.hlsVideoSegmentFormat];

	const metadata = new mediaApi.GenericMediaMetadata();
	metadata.title = spec.title;
	media.metadata = metadata;

	const request = new mediaApi.LoadRequest(media);
	request.currentTime = spec.currentTime;
	request.autoplay = spec.autoplay;

	return request;
}
