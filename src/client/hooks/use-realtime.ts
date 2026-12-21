import type { RealtimeEnvelope, RealtimeEventMap, RealtimeEventName, RealtimeResyncFrame } from "@reelvault/sdk";
import { useEffect, useRef, useSyncExternalStore } from "react";

import { reelvault } from "../client";

type EventCallback<T = unknown> = (data: T, event: RealtimeEnvelope<T>) => void;

export type RealtimeStatus = "idle" | "connecting" | "open" | "reconnecting";

// Listeners are stored under their event-type key, so the registry can only
// hand out callbacks that accept the narrowest payload — dispatch re-checks the
// message shape before invoking them.
type StoredEventCallback = EventCallback<never>;

function isRealtimeEnvelope(value: unknown): value is RealtimeEnvelope<never> {
	return (
		typeof value === "object" &&
		value !== null &&
		"type" in value &&
		"data" in value &&
		"seq" in value &&
		"timestamp" in value &&
		"version" in value &&
		typeof value.type === "string" &&
		typeof value.seq === "number" &&
		typeof value.timestamp === "string" &&
		value.version === 1
	);
}

function parseRealtimeEnvelope(raw: unknown): RealtimeEnvelope<never> | null {
	if (typeof raw !== "string") return null;

	try {
		const parsed: unknown = JSON.parse(raw);

		return isRealtimeEnvelope(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

function isPongMessage(value: unknown): boolean {
	return typeof value === "object" && value !== null && "type" in value && value.type === "pong";
}

function isResyncFrame(value: unknown): value is RealtimeResyncFrame {
	return (
		typeof value === "object" &&
		value !== null &&
		"type" in value &&
		"seq" in value &&
		"version" in value &&
		typeof value.seq === "number" &&
		value.version === 1 &&
		(value.type === "resync.complete" || value.type === "resync.reset")
	);
}

function parseJsonLoose(raw: unknown): unknown {
	if (typeof raw !== "string") return null;

	try {
		return JSON.parse(raw);
	} catch {
		return null;
	}
}

function isControlFrame(value: unknown): value is Record<string, unknown> & { type: string } {
	return typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";
}

// Must stay below the server's 60 s stale-connection timeout so an idle-but-
// healthy socket is never reaped.
const PING_INTERVAL_MS = 25_000;
// Reset the reconnect backoff only after the socket has stayed up this long — a
// server that accepts then immediately closes must not cause a 1 s retry loop.
const STABLE_CONNECTION_MS = 5_000;
// WebSocket close codes that mean "retrying cannot succeed" (auth rejected).
const AUTH_CLOSE_CODES = new Set([4001, 4401, 4403]);

// Module-level external store so any component (e.g. navbar indicator) can
// observe connection health without plumbing through the providers.
let realtimeStatus: RealtimeStatus = "idle";
const statusListeners = new Set<() => void>();

function setRealtimeStatus(next: RealtimeStatus): void {
	if (realtimeStatus === next) return;

	realtimeStatus = next;
	for (const listener of statusListeners) listener();
}

export function getRealtimeStatus(): RealtimeStatus {
	return realtimeStatus;
}

export function subscribeRealtimeStatus(listener: () => void): () => void {
	statusListeners.add(listener);

	return () => statusListeners.delete(listener);
}

function getRealtimeConnectedSnapshot(): boolean {
	return realtimeStatus === "open";
}

function getServerRealtimeConnectedSnapshot(): false {
	return false;
}

/**
 * Whether the realtime socket is currently open. Unknown/connecting counts
 * as not connected, so status polls keep running until the socket opens —
 * connected is the only state where realtime events can be trusted to keep
 * the caches fresh (reconnect and resync refetch the active queries).
 */
export function useRealtimeConnected(): boolean {
	return useSyncExternalStore(subscribeRealtimeStatus, getRealtimeConnectedSnapshot, getServerRealtimeConnectedSnapshot);
}

// Replay markers are a quiet status signal: the indicator can show a brief pill,
// but a gap never raises a toast — the affected data is refetched in the background.
export type RealtimeResyncState = "idle" | "reset";

let resyncState: RealtimeResyncState = "idle";
let resyncTimer: ReturnType<typeof setTimeout> | null = null;
const RESYNC_STATUS_MS = 4_000;
const resyncListeners = new Set<() => void>();
const resyncResetListeners = new Set<(scope: string) => void>();

function setResyncState(next: RealtimeResyncState): void {
	if (resyncState === next) return;

	if (resyncTimer) {
		clearTimeout(resyncTimer);
		resyncTimer = null;
	}
	resyncState = next;
	if (next === "reset") {
		resyncTimer = setTimeout(() => {
			resyncTimer = null;
			setResyncState("idle");
		}, RESYNC_STATUS_MS);
	}
	for (const listener of resyncListeners) listener();
}

export function getResyncState(): RealtimeResyncState {
	return resyncState;
}

export function subscribeResyncState(listener: () => void): () => void {
	resyncListeners.add(listener);

	return () => resyncListeners.delete(listener);
}

/** Called after a gap reset, so the provider can refetch the caches the missed events would have updated. */
export function onResyncReset(listener: (scope: string) => void): () => void {
	resyncResetListeners.add(listener);

	return () => resyncResetListeners.delete(listener);
}

// Auth gate: without a session every connect attempt is a guaranteed 401
// handshake (public pages like /setup subscribe through hooks mounted above the
// session provider), so connections and reconnect loops stay disabled until the
// session provider confirms an authenticated user.
let connectionAllowed = false;

class RealtimeConnection {
	private socket: WebSocket | null = null;
	private readonly listeners = new Map<string, Set<StoredEventCallback>>();
	private readonly sessionSubscriptions = new Set<string>();
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private reconnectAttempts = 0;
	private isConnecting = false;
	private currentProfileId: string | null = null;
	private pingTimer: ReturnType<typeof setInterval> | null = null;
	private lastPongAt = 0;
	private stableTimer: ReturnType<typeof setTimeout> | null = null;
	/** Highest sequence seen per scope, so a profile switch never replays another profile's cursor. */
	private readonly lastSeqByScope = new Map<string, number>();

	constructor() {
		// While the tab/app is hidden (phone in pocket, background tab) a dead
		// socket must not trigger endless reconnect attempts; we resume eagerly
		// when the page becomes visible again.
		if (typeof document !== "undefined") {
			document.addEventListener("visibilitychange", this.handleVisibilityChange);
		}
	}

	private readonly handleVisibilityChange = (): void => {
		if (typeof document === "undefined") return;

		if (document.visibilityState !== "visible") return;

		if (!(this.socket || this.isConnecting)) {
			if (this.reconnectTimer) {
				clearTimeout(this.reconnectTimer);
				this.reconnectTimer = null;
			}

			this.connect();
		}
	};

	private readonly handleOpen = (): void => {
		this.isConnecting = false;
		setRealtimeStatus("open");
		this.lastPongAt = Date.now();
		this.startHeartbeat();
		// Delay the backoff reset until the socket proves stable.
		if (this.stableTimer) clearTimeout(this.stableTimer);

		this.stableTimer = setTimeout(() => {
			this.stableTimer = null;
			this.reconnectAttempts = 0;
		}, STABLE_CONNECTION_MS);
		// Re-attach HLS session subscriptions after (re)connect — playback
		// command delivery is routed by subscribed session id.
		for (const sessionId of this.sessionSubscriptions) {
			this.sendSubscribeSession(sessionId);
		}
	};

	private startHeartbeat(): void {
		this.stopHeartbeat();
		this.pingTimer = setInterval(() => {
			if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;

			// A missed pong means the socket is half-open (server writing into a
			// dead peer); close so the normal reconnect path takes over.
			if (this.lastPongAt < Date.now() - PING_INTERVAL_MS * 2) {
				this.socket.close();

				return;
			}

			this.socket.send(JSON.stringify({ type: "ping" }));
		}, PING_INTERVAL_MS);
	}

	private stopHeartbeat(): void {
		if (this.pingTimer) {
			clearInterval(this.pingTimer);
			this.pingTimer = null;
		}
	}

	private readonly handleMessage = (event: MessageEvent): void => {
		// Ignore non-JSON messages (e.g. heartbeat pong) — parse returns null.
		const message = parseRealtimeEnvelope(event.data);
		if (!message) {
			const control = parseJsonLoose(event.data);
			if (isPongMessage(control)) {
				this.lastPongAt = Date.now();
			} else if (isResyncFrame(control)) {
				this.handleResyncFrame(control);
			} else {
				this.handleControlFrame(control);
			}

			return;
		}

		const scope = this.scopeKey();
		this.lastSeqByScope.set(scope, Math.max(this.lastSeqByScope.get(scope) ?? 0, message.seq));

		const handlers = this.listeners.get(message.type);
		if (handlers) {
			for (const handler of handlers) {
				// One throwing listener must not stop the others for this event.
				try {
					handler(message.data, message);
				} catch (error) {
					console.error("Realtime event handler failed", error, { type: message.type });
				}
			}
		}

		// Wildcard listeners
		const allHandlers = this.listeners.get("*");
		if (allHandlers) {
			for (const handler of allHandlers) {
				try {
					handler(message.data, message);
				} catch (error) {
					console.error("Realtime wildcard handler failed", error, { type: message.type });
				}
			}
		}
	};

	private handleResyncFrame(frame: RealtimeResyncFrame): void {
		const scope = this.scopeKey();
		// The marker carries the server's current sequence. Advancing the cursor
		// to it keeps the next reconnect from replaying already-refetched data.
		this.lastSeqByScope.set(scope, Math.max(this.lastSeqByScope.get(scope) ?? 0, frame.seq));

		if (frame.type === "resync.complete") {
			setResyncState("idle");

			return;
		}

		setResyncState("reset");
		for (const listener of resyncResetListeners) listener(scope);
	}

	/** Control frames are not `RealtimeEnvelope`s: they carry no data/timestamp. */
	private handleControlFrame(value: unknown): void {
		if (!isControlFrame(value)) return;

		if (value.type === "session:subscribe:denied" && typeof value.sessionId === "string") {
			// Over the per-connection cap (or ownership denied) — stop resending it.
			this.sessionSubscriptions.delete(value.sessionId);

			return;
		}
	}

	private readonly handleClose = (event: CloseEvent): void => {
		const wasOpen = this.socket !== null;
		this.cleanup();
		// Auth rejection: retrying the same socket cannot succeed; the next API
		// 401 drives the re-authentication redirect instead.
		if (AUTH_CLOSE_CODES.has(event.code)) {
			setRealtimeStatus("idle");

			return;
		}

		setRealtimeStatus(wasOpen || realtimeStatus === "open" ? "reconnecting" : "idle");
		this.scheduleReconnect();
	};

	private readonly handleError = (): void => {
		this.cleanup();
		setRealtimeStatus(realtimeStatus === "idle" ? "idle" : "reconnecting");
		this.scheduleReconnect();
	};

	setProfileId(profileId: string | null | undefined): void {
		const nextProfileId = profileId ?? null;
		if (this.currentProfileId === nextProfileId) return;

		this.currentProfileId = nextProfileId;
		if (this.socket || this.isConnecting) {
			this.disconnect();
			this.connect();
		}
	}

	private scopeKey(): string {
		return this.currentProfileId ? `profile:${this.currentProfileId}` : "user";
	}

	connect(): void {
		if (typeof window === "undefined" || !connectionAllowed || this.socket || this.isConnecting) return;

		this.isConnecting = true;
		setRealtimeStatus(this.reconnectAttempts > 0 ? "reconnecting" : "connecting");

		try {
			const scope = this.scopeKey();
			const since = this.lastSeqByScope.get(scope);
			// A user-scoped socket has no client-visible scope id; the server resolves
			// it from the session and ignores any cursor we cannot name safely.
			const query = {
				compact: true,
				...(this.currentProfileId ? { profileId: this.currentProfileId, scope, ...(since === undefined ? {} : { since }) } : {}),
			};
			const url = reelvault.events.getWebSocketUrl(query);
			const ws = new WebSocket(url);
			this.socket = ws;
			ws.addEventListener("open", this.handleOpen);
			ws.addEventListener("message", this.handleMessage);
			ws.addEventListener("close", this.handleClose);
			ws.addEventListener("error", this.handleError);
		} catch {
			this.cleanup();
			setRealtimeStatus("reconnecting");
			this.scheduleReconnect();
		}
	}

	subscribe(eventType: string, callback: StoredEventCallback): () => void {
		let handlers = this.listeners.get(eventType);
		if (!handlers) {
			handlers = new Set();
			this.listeners.set(eventType, handlers);
		}

		handlers.add(callback);

		if (!(this.socket || this.isConnecting)) {
			this.connect();
		}

		return () => {
			handlers.delete(callback);
			if (handlers.size === 0) {
				this.listeners.delete(eventType);
			}
		};
	}

	/**
	 * Subscribes this WS connection to an HLS playback session so server-sent
	 * `playback:command` events reach this client. Re-sent automatically after
	 * every (re)connect until `unsubscribeFromSession` is called.
	 */
	subscribeToSession(sessionId: string): void {
		if (!sessionId) return;

		const wasAlreadyAdded = this.sessionSubscriptions.has(sessionId);
		this.sessionSubscriptions.add(sessionId);
		if (!(this.socket || this.isConnecting)) {
			this.connect();
		}

		if (!wasAlreadyAdded || (this.socket && this.socket.readyState === WebSocket.OPEN)) {
			this.sendSubscribeSession(sessionId);
		}
	}

	unsubscribeFromSession(sessionId: string): void {
		if (!sessionId) return;

		this.sessionSubscriptions.delete(sessionId);
		if (this.socket && this.socket.readyState === WebSocket.OPEN) {
			this.socket.send(JSON.stringify({ type: "unsubscribe_session", sessionId }));
		}
	}

	disconnect(): void {
		if (this.reconnectTimer) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}

		// Explicit teardown (logout / profile switch) must drop playback
		// subscriptions too, otherwise the next session replays another
		// user/profile's session ids into `subscribe_session`.
		this.sessionSubscriptions.clear();
		this.cleanup();
		setResyncState("idle");
		setRealtimeStatus("idle");
	}

	private sendSubscribeSession(sessionId: string): void {
		if (this.socket && this.socket.readyState === WebSocket.OPEN) {
			this.socket.send(JSON.stringify({ type: "subscribe_session", sessionId }));
		}
	}

	private cleanup(): void {
		this.isConnecting = false;
		this.stopHeartbeat();
		if (this.stableTimer) {
			clearTimeout(this.stableTimer);
			this.stableTimer = null;
		}

		if (this.socket) {
			const ws = this.socket;
			ws.removeEventListener("open", this.handleOpen);
			ws.removeEventListener("message", this.handleMessage);
			ws.removeEventListener("close", this.handleClose);
			ws.removeEventListener("error", this.handleError);
			try {
				ws.close();
			} catch {
				// Ignore close error
			}

			this.socket = null;
		}
	}

	private scheduleReconnect(): void {
		if (this.reconnectTimer) return;

		// No session: retrying cannot succeed until the provider re-enables it.
		if (!connectionAllowed) return;

		// Hidden page: skip scheduling entirely — handleVisibilityChange reconnects
		// as soon as the page is visible again.
		if (typeof document === "undefined") return;

		if (document.visibilityState === "hidden") return;

		const base = Math.min(10_000, 1000 * 2 ** this.reconnectAttempts);
		// Jitter the backoff (50-100% of base) so a server restart does not make
		// every client retry on the same schedule (thundering herd).
		const delay = Math.round(base * (0.5 + Math.random() * 0.5));
		this.reconnectAttempts++;
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			this.connect();
		}, delay);
	}
}

export const realtimeConnection = new RealtimeConnection();

export function setRealtimeConnectionAllowed(allowed: boolean): void {
	connectionAllowed = allowed;
	if (!allowed) realtimeConnection.disconnect();
}

/**
 * Names a listener may subscribe to: the SDK's declared events, plus the one
 * carve-out the markers page listens for before the SDK declares it and the
 * server broadcasts it (see the listener in `markers-page.tsx`). A typo'd name
 * outside this union fails compilation instead of silently never firing.
 */
export type WebsiteRealtimeEventName = RealtimeEventName | "media-markers:changed";

export function useRealtimeEvent<T = undefined, E extends WebsiteRealtimeEventName = WebsiteRealtimeEventName>(
	eventType: E,
	callback: EventCallback<[T] extends [undefined] ? (E extends keyof RealtimeEventMap ? RealtimeEventMap[E] : unknown) : T>,
): void {
	const callbackRef = useRef(callback);

	useEffect(() => {
		callbackRef.current = callback;
	});

	useEffect(() => {
		const unsubscribe = realtimeConnection.subscribe(eventType, (data, event) => {
			callbackRef.current(data, event);
		});

		return unsubscribe;
	}, [eventType]);
}
