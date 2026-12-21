import { afterEach, describe, expect, test } from "bun:test";

import {
	EVENTS_WS_PATH,
	eventsWebSocketHandlers,
	isWebSocketUpgrade,
	openWebSocketWithHeaders,
	proxyWebSocketUpgrade,
} from "./server-ws-proxy";

/**
 * The standalone server must bridge the browser realtime socket to the
 * upstream API socket: a plain HTTP proxy fetch cannot carry the 101
 * upgrade. A stub upstream records the handshake headers (the session cookie
 * is the socket's only credential) and echoes frames; the test drives a real
 * client socket through a real proxy server on test ports.
 */

interface StubSeen {
	cookie: string | null;
	origin: string | null;
	secFetchSite: string | null;
	xForwardedFor: string | null;
	xForwardedHost: string | null;
	xForwardedProto: string | null;
	upstreamOpened: boolean;
	upstreamClosed: boolean;
}

function createStubUpstream(options: { closeOnOpen?: boolean } = {}) {
	const seen: StubSeen = {
		cookie: null,
		origin: null,
		secFetchSite: null,
		xForwardedFor: null,
		xForwardedHost: null,
		xForwardedProto: null,
		upstreamOpened: false,
		upstreamClosed: false,
	};
	const server = Bun.serve({
		port: 0,
		fetch(req, srv) {
			const url = new URL(req.url);
			if (url.pathname !== EVENTS_WS_PATH) return new Response("no", { status: 404 });
			seen.cookie = req.headers.get("cookie");
			seen.origin = req.headers.get("origin");
			seen.secFetchSite = req.headers.get("sec-fetch-site");
			seen.xForwardedFor = req.headers.get("x-forwarded-for");
			seen.xForwardedHost = req.headers.get("x-forwarded-host");
			seen.xForwardedProto = req.headers.get("x-forwarded-proto");

			return srv.upgrade(req) ? undefined : new Response("upgrade refused", { status: 400 });
		},
		websocket: {
			open(ws) {
				seen.upstreamOpened = true;
				if (options.closeOnOpen) ws.close();
				else ws.send("welcome");
			},
			message(ws, message) {
				ws.send(`echo:${String(message)}`);
			},
			close() {
				seen.upstreamClosed = true;
			},
		},
	});

	return { server, seen };
}

function createProxyServer(upstreamPort: number) {
	return Bun.serve({
		port: 0,
		websocket: eventsWebSocketHandlers,
		fetch(req, srv) {
			const url = new URL(req.url);
			if (url.pathname !== EVENTS_WS_PATH) return new Response("no", { status: 404 });
			if (!isWebSocketUpgrade(req)) return new Response("not an upgrade", { status: 400 });

			const upgraded = proxyWebSocketUpgrade(req, srv, `http://127.0.0.1:${upstreamPort}`, srv.requestIP(req)?.address);

			return upgraded ? undefined : new Response("Bad Gateway", { status: 502 });
		},
	});
}

const sleep = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});

function portOf(server: { port?: number | undefined }): number {
	if (server.port === undefined) throw new Error("test server has no port");

	return server.port;
}

async function waitFor(predicate: () => boolean, timeoutMs = 3000): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	while (!predicate()) {
		if (Date.now() > deadline) throw new Error("timed out waiting for condition");
		await sleep(10);
	}
}

describe("standalone realtime socket bridge", () => {
	let upstream: ReturnType<typeof createStubUpstream> | undefined;
	let proxy: ReturnType<typeof createProxyServer> | undefined;
	let client: WebSocket | undefined;

	afterEach(async () => {
		client?.close();
		await proxy?.stop(true);
		await upstream?.server.stop(true);
		client = undefined;
		proxy = undefined;
		upstream = undefined;
	});

	test("bridges frames both ways, forwards the session cookie, and closes upstream with the client", async () => {
		upstream = createStubUpstream();
		proxy = createProxyServer(portOf(upstream.server));
		const messages: string[] = [];

		client = openWebSocketWithHeaders(`ws://127.0.0.1:${String(proxy.port)}${EVENTS_WS_PATH}?compact=1`, {
			Cookie: "session=test-cookie",
		});
		client.addEventListener("message", (event: MessageEvent) => messages.push(String(event.data)));

		// Upstream -> downstream: the stub's greeting crosses the bridge.
		await waitFor(() => messages.includes("welcome"));

		await new Promise<void>((resolve, reject) => {
			client?.addEventListener("open", () => resolve(), { once: true });
			client?.addEventListener("error", () => reject(new Error("client socket error")), { once: true });
			if (client?.readyState === WebSocket.OPEN) resolve();
		});
		client.send("hello");

		// Downstream -> upstream -> downstream: the echo crosses back.
		await waitFor(() => messages.includes("echo:hello"));

		// The stub saw the browser's same-origin cookie (set here as a header,
		// as a browser would send it same-origin) plus the forwarded trio.
		expect(upstream.seen.cookie).toBe("session=test-cookie");
		expect(upstream.seen.xForwardedHost).toContain("127.0.0.1");
		expect(upstream.seen.xForwardedProto).toBe("http");
		expect(upstream.seen.xForwardedFor).toContain("127.0.0.1");

		// Closing the client closes the upstream socket (no leaked pair).
		client.close();
		await waitFor(() => upstream?.seen.upstreamClosed === true);
	});

	test("forwards the browser Origin and Sec-Fetch-Site so the API can apply its WebSocket origin guard", async () => {
		upstream = createStubUpstream();
		proxy = createProxyServer(portOf(upstream.server));

		client = openWebSocketWithHeaders(`ws://127.0.0.1:${String(proxy.port)}${EVENTS_WS_PATH}`, {
			Cookie: "session=test-cookie",
			Origin: "https://evil.lan",
			"Sec-Fetch-Site": "cross-site",
		});
		await waitFor(() => upstream?.seen.upstreamOpened === true);

		expect(upstream.seen.origin).toBe("https://evil.lan");
		expect(upstream.seen.secFetchSite).toBe("cross-site");
	});

	test("keeps an outer proxy's X-Forwarded-Proto instead of overwriting it with http", async () => {
		upstream = createStubUpstream();
		proxy = createProxyServer(portOf(upstream.server));

		client = openWebSocketWithHeaders(`ws://127.0.0.1:${String(proxy.port)}${EVENTS_WS_PATH}`, {
			"X-Forwarded-Proto": "https",
		});
		await waitFor(() => upstream?.seen.upstreamOpened === true);

		expect(upstream.seen.xForwardedProto).toBe("https");
	});

	test("an upstream that closes on open closes the client instead of leaving it peerless", async () => {
		upstream = createStubUpstream({ closeOnOpen: true });
		const proxyServer = createProxyServer(portOf(upstream.server));
		proxy = proxyServer;

		const closed = new Promise<void>((resolve) => {
			client = openWebSocketWithHeaders(`ws://127.0.0.1:${String(proxyServer.port)}${EVENTS_WS_PATH}?compact=1`, {});
			client.addEventListener("close", () => resolve(), { once: true });
		});

		// Whether the upstream close lands before or after the downstream
		// attaches, the browser socket must end up closed, never attached
		// to a dead peer.
		await closed;
		expect(upstream.seen.upstreamOpened).toBe(true);
	});

	test("a refused downstream upgrade closes the upstream socket instead of leaking it", async () => {
		upstream = createStubUpstream();
		const upstreamPort = portOf(upstream.server);

		// Deterministic pin: swap the global WebSocket constructor (the module
		// reads it at call time) for a fake that records close() calls, so the
		// assertion proves closeUpstream ran — not merely that no peer leaked
		// into the stub within a settle window.
		const closeCalls: string[] = [];
		class FakeWebSocket {
			static CONNECTING = 0;
			static OPEN = 1;
			static CLOSING = 2;
			static CLOSED = 3;

			readyState = FakeWebSocket.CONNECTING;

			constructor(url: string | URL) {
				closeCalls.push(`open:${String(url)}`);
			}

			addEventListener(): void {
				// The bridge registers handshake listeners; the refusal path never fires them.
			}

			send(): void {
				// No downstream ever attaches on the refusal path.
			}

			close(): void {
				closeCalls.push("close");
			}
		}
		const originalWebSocket = globalThis.WebSocket;
		// Reflect.set keeps the fake install cast-free: the fake intentionally
		// does not satisfy the DOM WebSocket constructor type.
		Reflect.set(globalThis, "WebSocket", FakeWebSocket);

		const refusingProxy = Bun.serve({
			port: 0,
			websocket: eventsWebSocketHandlers,
			fetch(req) {
				const url = new URL(req.url);
				if (url.pathname !== EVENTS_WS_PATH) return new Response("no", { status: 404 });
				if (!isWebSocketUpgrade(req)) return new Response("not an upgrade", { status: 400 });

				const upgraded = proxyWebSocketUpgrade(req, { upgrade: () => false }, `http://127.0.0.1:${String(upstreamPort)}`, "127.0.0.1");

				return upgraded ? undefined : new Response("Bad Gateway", { status: 502 });
			},
		});
		try {
			const response = await fetch(`http://127.0.0.1:${String(refusingProxy.port)}${EVENTS_WS_PATH}`, {
				headers: { connection: "Upgrade", upgrade: "websocket" },
			});
			expect(response.status).toBe(502);

			// Primary pin: with `upgrade === () => false` the upstream socket
			// the bridge opened received close() exactly once.
			expect(closeCalls.filter((call) => call.startsWith("open:"))).toHaveLength(1);
			expect(closeCalls.filter((call) => call === "close")).toHaveLength(1);

			// Secondary pin (kept): no peer is left hanging at the stub upstream.
			// Closing a still-connecting Bun client socket aborts its handshake,
			// so the stub may legitimately never see the connection at all; what
			// must not happen is the leaked peer the pre-fix code left behind:
			// opened and never closed. A leaked loopback connection would have
			// opened long before this settle window ends.
			await sleep(500);
			expect(upstream.seen.upstreamOpened && !upstream.seen.upstreamClosed).toBe(false);
		} finally {
			globalThis.WebSocket = originalWebSocket;
			await refusingProxy.stop(true);
		}
	});

	test("a plain HTTP request to the events path is not upgraded", async () => {
		upstream = createStubUpstream();
		proxy = createProxyServer(portOf(upstream.server));

		const response = await fetch(`http://127.0.0.1:${String(proxy.port)}${EVENTS_WS_PATH}`);

		expect(response.status).toBe(400);
		expect(upstream.seen.cookie).toBeNull();
	});
});
