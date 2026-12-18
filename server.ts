import path from "node:path";
import { forwardedProtoFor, withSpaSecurityHeaders } from "./server-security";
import { EVENTS_WS_PATH, eventsWebSocketHandlers, isWebSocketUpgrade, proxyWebSocketUpgrade, type WsProxySocket } from "./server-ws-proxy";

/** Reads an env var, treating unset and empty the same, with a fallback. */
function envValue(name: string, fallback: string): string {
	const value = process.env[name];
	if (value === undefined || value === "") {
		return fallback;
	}

	return value;
}

const PORT = Number(envValue("PORT", "3000"));
const HOST = envValue("HOST", "0.0.0.0");
const DIST_DIR = path.resolve(import.meta.dirname, "./dist");

const indexHtml = Bun.file(path.join(DIST_DIR, "index.html"));

if (!(await indexHtml.exists())) {
	console.error("❌ 'dist/index.html' not found. Please run 'bun run build' before starting the production server.");
	process.exit(1);
}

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

let indexEntryCache: IndexEntry | undefined;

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
 * index.html with the same-origin marker and viewer preloads injected.
 * Keyed by stat (mtime+size), mirroring the integrated server: an in-place
 * dist swap is picked up without a restart instead of serving the frozen
 * entry (and its deleted hashed chunks) forever.
 */
async function getIndexEntry(): Promise<IndexEntry> {
	let key: string;
	try {
		const stat = await indexHtml.stat();
		key = `${Math.floor(stat.mtimeMs)}-${stat.size}`;
	} catch {
		if (indexEntryCache) return indexEntryCache;
		throw new Error("dist/index.html is unreadable");
	}

	if (indexEntryCache?.key === key) return indexEntryCache;

	const raw = await indexHtml.text();
	const headIndex = raw.indexOf(HEAD_TAG);
	const body =
		headIndex >= 0
			? `${raw.slice(0, headIndex + HEAD_TAG.length)}${API_ORIGIN_META_TAG}${VIEWER_PRELOAD_TAGS}${raw.slice(headIndex + HEAD_TAG.length)}`
			: raw;
	indexEntryCache = { key, body, etag: `W/"${key}"` };

	return indexEntryCache;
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

/** Resolves a request pathname to a file inside DIST_DIR, or undefined if it escapes it. */
// previously only leading `../` was stripped and the joined path was never
// checked against DIST_DIR.
function resolveDistPath(pathname: string): string | undefined {
	let decoded: string;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return undefined;
	}

	if (decoded.includes("\0")) return undefined;

	const resolved = path.resolve(DIST_DIR, `.${path.normalize(decoded)}`);

	return resolved === DIST_DIR || resolved.startsWith(DIST_DIR + path.sep) ? resolved : undefined;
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

/** Forwards an API request to the backend, passing the original host and client address along. */
function proxyToApi(req: Request, url: URL, clientIp: string | undefined): Promise<Response> {
	const targetUrl = new URL(url.pathname + url.search, API_PROXY_TARGET);
	// Ask the backend for an uncompressed body: Bun's fetch already decodes
	// the upstream encoding, so forwarding the original `content-encoding`
	// made the browser try to decode an already-decoded body
	// (ERR_CONTENT_DECODING_FAILED).
	const proxyHeaders = new Headers(req.headers);
	proxyHeaders.set("accept-encoding", "identity");

	// let the backend see the original client instead of this server.
	// `host` is dropped so fetch sets it for the target; the original goes
	// into x-forwarded-host.
	const originalHost = proxyHeaders.get("host");
	proxyHeaders.delete("host");
	if (originalHost) proxyHeaders.set("x-forwarded-host", originalHost);

	proxyHeaders.set("x-forwarded-proto", forwardedProtoFor(req, url.protocol.replace(":", "")));

	if (clientIp) {
		const previous = proxyHeaders.get("x-forwarded-for");
		proxyHeaders.set("x-forwarded-for", previous ? `${previous}, ${clientIp}` : clientIp);
	}

	return fetch(targetUrl.toString(), {
		method: req.method,
		headers: proxyHeaders,
		body: req.body,
		redirect: "manual",
		// Abort the upstream request when the browser disconnects; without this
		// an abandoned media/API request kept running against the backend.
		signal: req.signal,
	});
}

/**
 * Serves a regular file from DIST_DIR. Resolves to undefined when the path is missing or is a directory.
 * The precompressed .br/.gz sibling is used when the client accepts it.
 */
async function serveDistFile(req: Request, pathname: string, filePath: string): Promise<Response | undefined> {
	const file = Bun.file(filePath);
	if (!(await file.exists())) return undefined;

	const stat = await file.stat();
	if (stat.isDirectory()) return undefined;

	const fileName = path.basename(filePath);
	// Every HTML entry goes through the injected body so the marker is
	// always present (the precompressed .br/.gz siblings lack it).
	if (fileName === "index.html") return htmlResponse(req, await getIndexEntry());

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

async function serveSpa(req: Request, url: URL): Promise<Response> {
	const filePath = resolveDistPath(url.pathname);
	if (filePath === undefined) {
		return new Response("Forbidden", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
	}

	const served = await serveDistFile(req, url.pathname, filePath);
	if (served) return served;

	// A missing hashed asset must 404, not fall back to index.html — returning
	// HTML for a .js/.css request breaks caching and hides deploy mistakes.
	if (url.pathname.startsWith("/assets/")) {
		return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
	}

	return htmlResponse(req, await getIndexEntry());
}

Bun.serve<WsProxySocket>({
	port: PORT,
	hostname: HOST,
	websocket: eventsWebSocketHandlers,
	async fetch(req, server) {
		const url = new URL(req.url);

		if (API_PROXY_TARGET && url.pathname === EVENTS_WS_PATH && isWebSocketUpgrade(req)) {
			// A fetch() cannot return the upstream's 101 Switching Protocols, so
			// the realtime socket is upgraded here and bridged to the API socket
			// (see server-ws-proxy.ts); everything else uses the HTTP proxy below.
			const upgraded = proxyWebSocketUpgrade(req, server, API_PROXY_TARGET, server.requestIP(req)?.address);

			return upgraded ? undefined : new Response("Bad Gateway", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
		}

		if (API_PROXY_TARGET && (url.pathname.startsWith("/api") || url.pathname.startsWith("/v1"))) {
			return proxyToApi(req, url, server.requestIP(req)?.address);
		}

		const response = await serveSpa(req, url);
		return withSpaSecurityHeaders(req, response, url.protocol.replace(":", ""));
	},
});

// Startup banner goes to stdout, matching what console.log used to print.
// HOST/PORT come from our own env resolution, so they are always defined.
process.stdout.write(`ReelVault Website running at http://${HOST}:${PORT}\n`);
