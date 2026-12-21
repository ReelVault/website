import { detach } from "@/lib/detach";

import type { CastLoadSpec } from "./player-cast";

/**
 * Google Cast sender, loaded on first use from gstatic (the server CSP allows it
 * while casting is on). The URL is a fixed Google pointer whose contents change
 * server-side, so SRI cannot be pinned; it is accepted as a CSP-scoped fixed URL
 * (owner decision V-117 07-F-07) and loaded only when the viewer casts. The SDK
 * attaches itself to `window` (`window.cast`, `window.chrome.cast`) only after
 * the script has run, so it is read through `window` at call time and never at
 * import time.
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
		let settled = false;
		const timerRef: { current: number | undefined } = { current: undefined };
		// The script calls this once the framework is ready, or with false when the
		// browser cannot cast (for example Firefox). Settling detaches the
		// callback, so a late script answer cannot resolve a load that already
		// timed out (and a retry installs its own).
		function onAvailable(isAvailable: boolean): void {
			if (settled) return;

			settled = true;
			if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
			if (window.__onGCastApiAvailable === onAvailable) window.__onGCastApiAvailable = undefined;

			resolve(isAvailable);
		}

		timerRef.current = window.setTimeout(() => onAvailable(false), CAST_SCRIPT_TIMEOUT_MS);
		window.__onGCastApiAvailable = onAvailable;

		const script = document.createElement("script");
		script.src = CAST_SENDER_SCRIPT_URL;
		script.async = true;
		script.addEventListener("error", () => onAvailable(false));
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

/**
 * Loads and initializes the sender once. Never rejects: failures leave the
 * status "unavailable" and clear the cached promise, so the next entry hands
 * the cast button a fresh attempt instead of a permanent failure (a transient
 * network error while the framework script loads must not disable casting
 * until a page reload).
 */
export function ensureCastSender(): Promise<void> {
	if (initialization === null) {
		const pending = initialize();
		initialization = pending;
		detach(
			(async () => {
				await pending;
				if (initialization === pending && snapshot.status !== "ready") initialization = null;
			})(),
		);
	}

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
