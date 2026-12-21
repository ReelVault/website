import type { ServerWebSocket } from "bun";

import { forwardedProtoFor } from "./server-security";

/**
 * WebSocket proxying for the standalone server (`server.ts`).
 *
 * The browser realtime socket relies on the same-origin session cookie (a
 * browser socket can set no headers), so in standalone mode `server.ts` must
 * upgrade the client connection itself and bridge it to the upstream API
 * socket: a plain HTTP `fetch` proxy cannot carry a 101 Switching Protocols.
 * Verified against the Bun runtime in use (1.4.5): the client constructor
 * accepts a `headers` option and the cookie reaches the upstream handshake.
 */

/** The realtime endpoint the standalone server upgrades and bridges upstream. */
export const EVENTS_WS_PATH = "/v1/events/ws";

/** The Bun client constructor shape, including the options overload the DOM lib types omit. */
type BunWebSocketConstructor = new (url: string | URL, options?: Bun.WebSocketOptions) => WebSocket;

function isBunWebSocketConstructor(ctor: unknown): ctor is BunWebSocketConstructor {
	return typeof ctor === "function";
}

/**
 * Opens a client socket with handshake headers. The DOM lib types win in this
 * repo's tsconfig and declare only the protocols overload, while the Bun
 * runtime this module exclusively runs on accepts an options object — so the
 * constructor is narrowed with a guard (never an assertion past the types)
 * and rejected loudly if a non-Bun runtime ever loads the module.
 */
export function openWebSocketWithHeaders(url: string, headers: Record<string, string>): WebSocket {
	const ctor: unknown = WebSocket;
	if (!isBunWebSocketConstructor(ctor)) throw new Error("server-ws-proxy requires the Bun WebSocket client");

	return new ctor(url, { headers });
}

/** Frame shapes a Bun client socket can deliver and a server socket can send back. */
type ForwardableFrame = string | ArrayBuffer | Blob;

function isForwardableFrame(data: unknown): data is ForwardableFrame {
	return typeof data === "string" || data instanceof ArrayBuffer || data instanceof Blob;
}

/** One bridged pair: the downstream browser socket (attached on upgrade) and its upstream API socket. */
export interface WsProxySocket {
	/** Attaches the upgraded downstream socket and flushes anything the upstream already sent. */
	attachDownstream: (ws: ServerWebSocket<WsProxySocket>) => void;
	/** Forwards one downstream message upstream, queueing it while the upstream handshake is in flight. */
	sendToUpstream: (data: string | Buffer) => void;
	/** Closes the upstream socket (the downstream side is gone or broken). */
	closeUpstream: () => void;
}

/** True when the request is a WebSocket upgrade handshake. */
export function isWebSocketUpgrade(req: Request): boolean {
	return req.headers.get("upgrade")?.toLowerCase() === "websocket";
}

function upstreamHeaders(req: Request, url: URL, clientIp: string | undefined): Record<string, string> {
	const headers: Record<string, string> = {};

	// The session cookie is the socket's only credential — forward it verbatim.
	const cookie = req.headers.get("cookie");
	if (cookie) headers.cookie = cookie;

	// The API's WebSocket origin guard treats an absent Origin as a native client
	// and lets the handshake in, so both browser origin signals must cross the
	// proxy for the guard to apply.
	const origin = req.headers.get("origin");
	if (origin) headers.origin = origin;
	const secFetchSite = req.headers.get("sec-fetch-site");
	if (secFetchSite) headers["sec-fetch-site"] = secFetchSite;

	const originalHost = req.headers.get("host");
	if (originalHost) headers["x-forwarded-host"] = originalHost;
	headers["x-forwarded-proto"] = forwardedProtoFor(req, url.protocol.replace(":", ""));

	if (clientIp) {
		const previous = req.headers.get("x-forwarded-for");
		headers["x-forwarded-for"] = previous ? `${previous}, ${clientIp}` : clientIp;
	}

	return headers;
}

/** Opens the upstream socket for one downstream upgrade request and returns the bridge state to carry. */
export function openUpstreamWebSocket(req: Request, proxyTarget: string, clientIp: string | undefined): WsProxySocket {
	const url = new URL(req.url);
	const target = new URL(url.pathname + url.search, proxyTarget);
	target.protocol = target.protocol === "https:" ? "wss:" : "ws:";

	const upstreamSocket = openWebSocketWithHeaders(target.toString(), upstreamHeaders(req, url, clientIp));

	let downstream: ServerWebSocket<WsProxySocket> | undefined;
	let downstreamClosed = false;
	// Messages can race the handshake on both sides: downstream frames may
	// arrive before the upstream opens, upstream frames before the upgrade
	// attaches the downstream. Hold each side's early frames until its peer
	// is ready instead of dropping them.
	const queuedForUpstream: Array<string | Buffer> = [];
	const queuedForDownstream: ForwardableFrame[] = [];

	const closeDownstream = () => {
		if (downstreamClosed) return;
		downstreamClosed = true;
		// The pair is dead: drop any handshake-queued frames instead of
		// holding them until the bridge state is collected.
		queuedForDownstream.splice(0);
		queuedForUpstream.splice(0);
		downstream?.close();
	};

	// The client send() takes string | Blob | BufferSource; a Bun Buffer is an
	// ArrayBufferLike view, so binary frames are copied into a plain Uint8Array.
	const sendUpstream = (data: string | Buffer) => {
		upstreamSocket.send(typeof data === "string" ? data : new Uint8Array(data));
	};

	upstreamSocket.addEventListener("open", () => {
		for (const data of queuedForUpstream.splice(0)) sendUpstream(data);
	});
	upstreamSocket.addEventListener("message", (event: MessageEvent) => {
		if (downstreamClosed || !isForwardableFrame(event.data)) return;
		if (downstream) downstream.send(event.data);
		else queuedForDownstream.push(event.data);
	});
	upstreamSocket.addEventListener("close", closeDownstream);
	upstreamSocket.addEventListener("error", closeDownstream);

	return {
		attachDownstream(ws) {
			// The upstream already went away before this socket attached
			// (e.g. a fast refusal racing the downstream handshake): there
			// is no peer left to bridge to, so close instead of attaching
			// a zombie and flushing into the void.
			if (downstreamClosed) {
				ws.close();

				return;
			}
			downstream = ws;
			for (const data of queuedForDownstream.splice(0)) ws.send(data);
		},
		sendToUpstream(data) {
			if (upstreamSocket.readyState === WebSocket.OPEN) sendUpstream(data);
			else if (upstreamSocket.readyState === WebSocket.CONNECTING) queuedForUpstream.push(data);
			// CLOSING/CLOSED: the peer is gone; dropping is the only option.
		},
		closeUpstream() {
			queuedForDownstream.splice(0);
			queuedForUpstream.splice(0);
			upstreamSocket.close();
		},
	};
}

/** Minimal structural view of the `server.ts` server this module needs. */
export interface WsUpgradeServer {
	upgrade: (req: Request, options: { data: WsProxySocket }) => boolean;
}

/**
 * Upgrades a WebSocket handshake on the events path and bridges it to the
 * upstream API socket. Returns false when the request is not an upgrade or
 * the upgrade was refused (the caller answers 400/502 for the latter).
 */
export function proxyWebSocketUpgrade(req: Request, server: WsUpgradeServer, proxyTarget: string, clientIp: string | undefined): boolean {
	if (!isWebSocketUpgrade(req)) return false;

	const socket = openUpstreamWebSocket(req, proxyTarget, clientIp);

	const upgraded = server.upgrade(req, { data: socket });
	// A refused upgrade answers 502 to the client, but the upstream socket
	// opened above must not linger peerless (its frames would also pile up
	// in the downstream queue forever).
	if (!upgraded) socket.closeUpstream();

	return upgraded;
}

/** `Bun.serve` websocket handlers that forward every event to the bridged upstream socket. */
export const eventsWebSocketHandlers = {
	open(ws: ServerWebSocket<WsProxySocket>) {
		ws.data.attachDownstream(ws);
	},
	message(ws: ServerWebSocket<WsProxySocket>, message: string | Buffer) {
		ws.data.sendToUpstream(message);
	},
	close(ws: ServerWebSocket<WsProxySocket>) {
		ws.data.closeUpstream();
	},
	error(_error: Error, ws: ServerWebSocket<WsProxySocket>) {
		ws.data.closeUpstream();
	},
};
