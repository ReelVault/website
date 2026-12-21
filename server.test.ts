import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Server } from "bun";

import { parsePort, serveStandalone } from "./server";
import type { WsProxySocket } from "./server-ws-proxy";

/**
 * Integration coverage for the standalone server's request paths: the
 * production `serveStandalone` wiring runs against a temporary dist directory
 * and a dummy API upstream, so dropping a header wrapper (or the error
 * handler) from any branch fails here and not only in the helper unit tests.
 */

const NOINDEX = "noindex, nofollow, noarchive, nosnippet, noimageindex";
const INDEX_HTML = '<!doctype html><html><head><title>ReelVault</title></head><body><div id="root"></div></body></html>';

/** Origin of a listening server; `port` is typed optional but set once `serve` returns. */
function originFor(server: { port: number | undefined }): string {
	const { port } = server;
	if (port === undefined) throw new Error("Bun.serve returned no port");

	return `http://127.0.0.1:${port}`;
}

const INVALID_PORT_MESSAGE = /Invalid PORT/;

describe("parsePort", () => {
	test("accepts a plain integer in range", () => {
		expect(parsePort("3000")).toBe(3000);
		expect(parsePort(" 8080 ")).toBe(8080);
		expect(parsePort("1")).toBe(1);
		expect(parsePort("65535")).toBe(65535);
	});

	test("rejects values that Bun.serve would turn into NaN or a nonsense port", () => {
		for (const value of ["", "abc", "3030.9", "1e2", "0x10", "0", "65536", "-1"]) {
			expect(() => parsePort(value)).toThrow(INVALID_PORT_MESSAGE);
		}
	});
});

describe("standalone server request paths", () => {
	let distDir: string;
	let app: Server<WsProxySocket>;
	let upstream: Server<undefined>;
	let baseUrl: string;

	beforeAll(() => {
		distDir = mkdtempSync(join(tmpdir(), "reelvault-web-dist-"));
		writeFileSync(join(distDir, "index.html"), INDEX_HTML);
		mkdirSync(join(distDir, "assets"));
		writeFileSync(join(distDir, "assets", "app.js"), "console.log(1);\n");

		upstream = Bun.serve({
			port: 0,
			hostname: "127.0.0.1",
			fetch(req) {
				return Response.json({ path: new URL(req.url).pathname }, { headers: { "X-Upstream": "yes" } });
			},
		});
		app = serveStandalone({ distDir, apiProxyTarget: originFor(upstream) });
		baseUrl = originFor(app);
	});

	afterAll(async () => {
		await app.stop(true);
		await upstream.stop(true);
		rmSync(distDir, { recursive: true, force: true });
	});

	test("SPA HTML 200 carries the no-index header and the injected head tags", async () => {
		const response = await fetch(`${baseUrl}/some/deep/route`);

		expect(response.status).toBe(200);
		expect(response.headers.get("X-Robots-Tag")).toBe(NOINDEX);
		expect(response.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
		expect(await response.text()).toContain('<head><meta name="reelvault-api-origin" content="same-origin">');
	});

	test("SPA HTML omits the same-origin API marker when no API proxy is configured", async () => {
		const staticOnly = serveStandalone({ distDir, apiProxyTarget: "" });
		try {
			const response = await fetch(`${originFor(staticOnly)}/`);

			expect(response.status).toBe(200);
			const html = await response.text();
			expect(html).not.toContain("reelvault-api-origin");
			expect(html).not.toContain('rel="preload" as="fetch"');
		} finally {
			await staticOnly.stop(true);
		}
	});

	test("HTML 304 responses carry the no-index header", async () => {
		const etag = (await fetch(`${baseUrl}/`)).headers.get("ETag");
		expect(etag).not.toBeNull();

		const response = await fetch(`${baseUrl}/`, { headers: { "If-None-Match": etag ?? "" } });

		expect(response.status).toBe(304);
		expect(response.headers.get("X-Robots-Tag")).toBe(NOINDEX);
	});

	test("JS assets and their 304 carry the no-index header", async () => {
		const response = await fetch(`${baseUrl}/assets/app.js`);

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toContain("javascript");
		expect(response.headers.get("X-Robots-Tag")).toBe(NOINDEX);
		expect(await response.text()).toBe("console.log(1);\n");

		const etag = response.headers.get("ETag");
		const notModified = await fetch(`${baseUrl}/assets/app.js`, { headers: { "If-None-Match": etag ?? "" } });

		expect(notModified.status).toBe(304);
		expect(notModified.headers.get("X-Robots-Tag")).toBe(NOINDEX);
	});

	test("a missing hashed asset answers 404 with the no-index header", async () => {
		const response = await fetch(`${baseUrl}/assets/missing.js`);

		expect(response.status).toBe(404);
		expect(response.headers.get("X-Robots-Tag")).toBe(NOINDEX);
		expect(await response.text()).toBe("Not Found");
	});

	test("proxied API replies carry the no-index header", async () => {
		const response = await fetch(`${baseUrl}/v1/server`);

		expect(response.status).toBe(200);
		expect(response.headers.get("X-Robots-Tag")).toBe(NOINDEX);
		expect(response.headers.get("X-Upstream")).toBe("yes");
		expect(await response.json()).toEqual({ path: "/v1/server" });
	});

	test("a refused WebSocket upgrade answers 502 with the no-index header", async () => {
		// Upgrade header without a WebSocket key: Bun refuses the upgrade, so the handler answers 502.
		const response = await fetch(`${baseUrl}/v1/events/ws`, { headers: { Upgrade: "websocket", Connection: "Upgrade" } });

		expect(response.status).toBe(502);
		expect(response.headers.get("X-Robots-Tag")).toBe(NOINDEX);
	});

	test("an uncaught exception answers 500 with the no-index header", async () => {
		const log = spyOn(console, "error").mockImplementation(() => {
			// The proxy logs the expected failure; the test output stays readable.
		});
		// A target without a scheme makes proxyToApi's `new URL` throw outside its try.
		const broken = serveStandalone({ distDir, apiProxyTarget: "localhost:3030" });
		try {
			const response = await fetch(`${originFor(broken)}/api/x`);

			expect(response.status).toBe(500);
			expect(response.headers.get("X-Robots-Tag")).toBe(NOINDEX);
			expect(await response.text()).toBe("Internal Server Error");
		} finally {
			await broken.stop(true);
			log.mockRestore();
		}
	});
});
