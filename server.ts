import path from "node:path";

import type { Server } from "bun";

import { proxyToApi } from "./server-proxy";
import { withNoIndexHeader, withSpaSecurityHeaders } from "./server-security";
import { EVENTS_WS_PATH, eventsWebSocketHandlers, isWebSocketUpgrade, proxyWebSocketUpgrade, type WsProxySocket } from "./server-ws-proxy";

/** Reads an env var, treating unset and empty the same, with a fallback. */
function envValue(name: string, fallback: string): string {
	const value = process.env[name];
	if (value === undefined || value === "") {
		return fallback;
	}

	return value;
}

const PORT_PATTERN = /^\d+$/;

/**
 * Parses `PORT`: a plain integer in 1..65535. Invalid input fails with a clear
 * message here instead of reaching `Bun.serve` as `NaN` and crashing obscurely.
 */
export function parsePort(value: string): number {
	const port = Number(value);
	if (!(PORT_PATTERN.test(value.trim()) && Number.isInteger(port)) || port < 1 || port > 65535) {
		throw new Error(`Invalid PORT "${value}": expected an integer between 1 and 65535.`);
	}

	return port;
}

const PORT = parsePort(envValue("PORT", "3000"));
const HOST = envValue("HOST", "0.0.0.0");
const DIST_DIR = path.resolve(import.meta.dirname, "./dist");
const API_PROXY_TARGET = envValue("REELVAULT_API_URL", envValue("VITE_REELVAULT_API_URL", ""));

const HTML_CONTENT_TYPE = "text/html; charset=utf-8";
const HEAD_TAG = "<head>";
/**
 * Tells the web client it is served by the API on the same origin, so it talks
 * to this server's `/v1` proxy instead of guessing localhost:3030. The ReelVault
 * server injects the same marker; without it a standalone `server.ts` deployment
 * loaded a blank app pointed at the wrong port.
 */
const API_ORIGIN_META_TAG = '<meta name="reelvault-api-origin" content="same-origin">';
/**
 * Starts the viewer's three public reads (server, setup, announcement) at
 * HTML-parse time instead of after the entry graph downloads and executes:
 * root `beforeLoad` awaits those same requests on every cold route. Measured reuse: the SDK fetcher's `cache: "no-cache"`
 * still consumes the preload (exactly one network request — see the wave-2
 * network evidence). Same-origin only, exactly like the marker above; the
 * integrated server needs the matching injection (cross-repo).
 */
const VIEWER_PRELOAD_TAGS = ["/v1/server", "/v1/setup", "/v1/announcement"]
	.map((href) => `<link rel="preload" as="fetch" href="${href}" crossorigin="use-credentials">`)
	.join("");

/** Files that must never be served from a stale cache (update checks read them). */
const NO_CACHE_FILES = new Set(["version.json", "sw.js", "registerSW.js"]);
// Workbox runtime file is content-hashed (`workbox-<hash>.js`) — must not be
// cached long-term or the service worker can keep loading a stale runtime.
const NO_CACHE_PREFIXES = ["workbox-"];

interface IndexEntry {
	key: string;
	body: string;
	etag: string;
}

/** One dist directory and its cached index entry (keyed by stat, see `getIndexEntry`). */
interface SpaFiles {
	distDir: string;
	indexHtml: Bun.BunFile;
	proxyApi: boolean;
	indexEntry?: IndexEntry;
}

/** Weak validator for one served representation (encoding variants differ). */
function etagFor(stat: { mtimeMs: number; size: number }, encoding?: string): string {
	return encoding ? `W/"${Math.floor(stat.mtimeMs)}-${stat.size}-${encoding}"` : `W/"${Math.floor(stat.mtimeMs)}-${stat.size}"`;
}

function stripWeakPrefix(value: string): string {
	return value.startsWith("W/") ? value.slice(2) : value;
}

/** RFC 9110 weak comparison for If-None-Match, mirroring the integrated server. */
function matchesIfNoneMatch(header: string | null, etag: string): boolean {
	if (!header) return false;

	const target = stripWeakPrefix(etag);

	return header.split(",").some((candidate) => {
		const value = candidate.trim();

		return value === "*" || stripWeakPrefix(value) === target;
	});
}

/**
 * index.html with the same-origin marker and viewer preloads injected when
 * this server proxies `/v1` and `/api`. Without a proxy those tags would point
 * the client at a same-origin API that does not exist.
 * Keyed by stat (mtime+size), mirroring the integrated server: an in-place
 * dist swap is picked up without a restart instead of serving the frozen
 * entry (and its deleted hashed chunks) forever.
 */
async function getIndexEntry(files: SpaFiles): Promise<IndexEntry> {
	let key: string;
	try {
		const stat = await files.indexHtml.stat();
		key = `${Math.floor(stat.mtimeMs)}-${stat.size}`;
	} catch {
		if (files.indexEntry) return files.indexEntry;
		throw new Error("dist/index.html is unreadable");
	}

	if (files.indexEntry?.key === key) return files.indexEntry;

	const raw = await files.indexHtml.text();
	const headIndex = raw.indexOf(HEAD_TAG);
	const body =
		files.proxyApi && headIndex >= 0
			? `${raw.slice(0, headIndex + HEAD_TAG.length)}${API_ORIGIN_META_TAG}${VIEWER_PRELOAD_TAGS}${raw.slice(headIndex + HEAD_TAG.length)}`
			: raw;
	files.indexEntry = { key, body, etag: `W/"${key}"` };

	return files.indexEntry;
}

function htmlResponse(req: Request, entry: IndexEntry): Response {
	const headers: Record<string, string> = {
		"Content-Type": HTML_CONTENT_TYPE,
		"Cache-Control": "no-cache",
		ETag: entry.etag,
	};

	if (matchesIfNoneMatch(req.headers.get("if-none-match"), entry.etag)) {
		return new Response(null, { status: 304, headers });
	}

	return new Response(entry.body, { headers });
}

/** True when the Accept-Encoding header lists `encoding` with a non-zero q-value. */
// `includes("br")` also matched e.g. "gzip;q=0" tokens and substrings.
function acceptsEncoding(header: string, encoding: string): boolean {
	return header.split(",").some((part) => {
		const [token, ...params] = part.trim().split(";");
		if (token?.trim().toLowerCase() !== encoding) return false;

		const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));

		return q === undefined || Number(q.slice(2)) > 0;
	});
}

/** Resolves a request pathname to a file inside `distDir`, or undefined if it escapes it. */
// previously only leading `../` was stripped and the joined path was never
// checked against the dist directory.
function resolveDistPath(distDir: string, pathname: string): string | undefined {
	let decoded: string;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return undefined;
	}

	if (decoded.includes("\0")) return undefined;

	const resolved = path.resolve(distDir, `.${path.normalize(decoded)}`);

	return resolved === distDir || resolved.startsWith(distDir + path.sep) ? resolved : undefined;
}

type CacheControl = "no-cache" | "public, max-age=31536000, immutable" | "public, max-age=3600";

/** Cache policy for a served file: update-check files are never cached, hashed assets are immutable, the rest is short-lived. */
function cacheControlFor(fileName: string, pathname: string): CacheControl {
	// version.json is polled for update checks; an hour of caching
	// would keep showing the previous version after a deploy.
	if (NO_CACHE_FILES.has(fileName) || NO_CACHE_PREFIXES.some((prefix) => fileName.startsWith(prefix))) return "no-cache";

	if (pathname.startsWith("/assets/")) return "public, max-age=31536000, immutable";

	return "public, max-age=3600";
}

/**
 * Serves a regular file from the dist directory. Resolves to undefined when the path is missing or is a directory.
 * The precompressed .br/.gz sibling is used when the client accepts it.
 */
async function serveDistFile(files: SpaFiles, req: Request, pathname: string, filePath: string): Promise<Response | undefined> {
	const file = Bun.file(filePath);
	if (!(await file.exists())) return undefined;

	const stat = await file.stat();
	if (stat.isDirectory()) return undefined;

	const fileName = path.basename(filePath);
	// Every HTML entry goes through the injected body so the marker is
	// always present (the precompressed .br/.gz siblings lack it).
	if (fileName === "index.html") return htmlResponse(req, await getIndexEntry(files));

	// Serve the precompressed sibling produced by vite-plugin-compression2
	// (.br/.gz) when the client advertises support, first existing variant
	// in preference order (mirrors the integrated server). Bun.file(.type)
	// keeps the MIME of the *original* asset, not of the .br/.gz suffix.
	const acceptEncoding = req.headers.get("accept-encoding") ?? "";
	let variantFile = file;
	let variantStat = stat;
	let variantEncoding: string | undefined;
	for (const encoding of ["br", "gzip"] as const) {
		if (!acceptsEncoding(acceptEncoding, encoding)) continue;
		const sibling = Bun.file(`${filePath}.${encoding === "br" ? "br" : "gz"}`);
		if (await sibling.exists()) {
			variantFile = sibling;
			variantStat = await sibling.stat();
			variantEncoding = encoding;
			break;
		}
	}

	const etag = etagFor(variantStat, variantEncoding);
	const headers: Record<string, string> = {
		"Cache-Control": cacheControlFor(fileName, pathname),
		Vary: "Accept-Encoding",
		ETag: etag,
		...(variantEncoding ? { "Content-Encoding": variantEncoding } : {}),
	};

	if (matchesIfNoneMatch(req.headers.get("if-none-match"), etag)) {
		return new Response(null, { status: 304, headers });
	}

	return new Response(variantFile, { headers: { ...headers, "Content-Type": file.type } });
}

async function serveSpa(files: SpaFiles, req: Request, url: URL): Promise<Response> {
	const filePath = resolveDistPath(files.distDir, url.pathname);
	if (filePath === undefined) {
		return new Response("Forbidden", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
	}

	const served = await serveDistFile(files, req, url.pathname, filePath);
	if (served) return served;

	// A missing hashed asset must 404, not fall back to index.html — returning
	// HTML for a .js/.css request breaks caching and hides deploy mistakes.
	if (url.pathname.startsWith("/assets/")) {
		return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
	}

	return htmlResponse(req, await getIndexEntry(files));
}

export interface StandaloneHandlerOptions {
	/** Directory with the built SPA (index.html, assets/). */
	distDir: string;
	/** Backend origin for `/api` and `/v1`; empty serves the SPA only. */
	apiProxyTarget: string;
}

/**
 * The standalone web server's request handler. Exported so the integration
 * test drives the real request paths (page, asset, 304, 404, proxy, refused
 * upgrade) instead of only the header helpers.
 */
export function createStandaloneHandler({ distDir, apiProxyTarget }: StandaloneHandlerOptions) {
	const files: SpaFiles = {
		distDir,
		indexHtml: Bun.file(path.join(distDir, "index.html")),
		proxyApi: apiProxyTarget !== "",
	};

	return async function handleRequest(req: Request, server: Server<WsProxySocket>): Promise<Response | undefined> {
		let url: URL;
		try {
			url = new URL(req.url);
		} catch {
			return withNoIndexHeader(new Response("Bad Request", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
		}

		if (apiProxyTarget && url.pathname === EVENTS_WS_PATH && isWebSocketUpgrade(req)) {
			// A fetch() cannot return the upstream's 101 Switching Protocols, so
			// the realtime socket is upgraded here and bridged to the API socket
			// (see server-ws-proxy.ts); everything else uses the HTTP proxy below.
			const upgraded = proxyWebSocketUpgrade(req, server, apiProxyTarget, server.requestIP(req)?.address);

			return upgraded
				? undefined
				: withNoIndexHeader(new Response("Bad Gateway", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
		}

		if (apiProxyTarget && (url.pathname.startsWith("/api") || url.pathname.startsWith("/v1"))) {
			return withNoIndexHeader(await proxyToApi(req, url, apiProxyTarget, server.requestIP(req)?.address));
		}

		const response = await serveSpa(files, req, url);
		return withSpaSecurityHeaders(req, response, url.protocol.replace(":", ""));
	};
}

/**
 * `Bun.serve` error handler: an uncaught exception in the request path still
 * answers with the no-index header instead of Bun's bare default 500.
 */
export function handleServerError(error: Error): Response {
	console.error("Unhandled web server error", error);

	return withNoIndexHeader(
		new Response("Internal Server Error", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } }),
	);
}

export interface StandaloneServerOptions extends StandaloneHandlerOptions {
	port?: number;
	hostname?: string;
}

/**
 * Starts the standalone web server with the production wiring: the SPA/proxy
 * handler, the no-index error handler and the realtime WebSocket bridge. The
 * integration test calls this too, so a dropped option fails there.
 */
export function serveStandalone({
	port = 0,
	hostname = "127.0.0.1",
	distDir,
	apiProxyTarget,
}: StandaloneServerOptions): Server<WsProxySocket> {
	return Bun.serve<WsProxySocket>({
		port,
		hostname,
		websocket: eventsWebSocketHandlers,
		fetch: createStandaloneHandler({ distDir, apiProxyTarget }),
		error: handleServerError,
	});
}

if (import.meta.main) {
	const indexHtml = Bun.file(path.join(DIST_DIR, "index.html"));

	if (!(await indexHtml.exists())) {
		console.error("❌ 'dist/index.html' not found. Please run 'bun run build' before starting the production server.");
		process.exit(1);
	}

	serveStandalone({ port: PORT, hostname: HOST, distDir: DIST_DIR, apiProxyTarget: API_PROXY_TARGET });

	// Startup banner goes to stdout, matching what console.log used to print.
	// HOST/PORT come from our own env resolution, so they are always defined.
	process.stdout.write(`ReelVault Website running at http://${HOST}:${PORT}\n`);
}
