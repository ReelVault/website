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
	xForwardedFor: string | null;
	xForwardedHost: string | null;
	xForwardedProto: string | null;
	upstreamClosed: boolean;
}

function createStubUpstream() {
	const seen: StubSeen = {
		cookie: null,
		xForwardedFor: null,
		xForwardedHost: null,
		xForwardedProto: null,
		upstreamClosed: false,
	};
	const server = Bun.serve({
		port: 0,
		fetch(req, srv) {
			const url = new URL(req.url);
			if (url.pathname !== EVENTS_WS_PATH) return new Response("no", { status: 404 });
			seen.cookie = req.headers.get("cookie");
			seen.xForwardedFor = req.headers.get("x-forwarded-for");
			seen.xForwardedHost = req.headers.get("x-forwarded-host");
			seen.xForwardedProto = req.headers.get("x-forwarded-proto");

			return srv.upgrade(req) ? undefined : new Response("upgrade refused", { status: 400 });
		},
		websocket: {
			open(ws) {
				ws.send("welcome");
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

	test("a plain HTTP request to the events path is not upgraded", async () => {
		upstream = createStubUpstream();
		proxy = createProxyServer(portOf(upstream.server));

		const response = await fetch(`http://127.0.0.1:${String(proxy.port)}${EVENTS_WS_PATH}`);

		expect(response.status).toBe(400);
		expect(upstream.seen.cookie).toBeNull();
	});
});
