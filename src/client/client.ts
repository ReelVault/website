import { type Fetcher, ReelVaultClient } from "@reelvault/sdk/client";

import { detach } from "@/lib/detach";
import { queryClient } from "@/lib/query-client";
import { buildSessionExpiredLoginUrl } from "@/utils/safe-link";

import { authKeys, viewerKeys } from "./utils/query-keys";

const IPV4_ADDRESS_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;
const TRAILING_SLASH_REGEX = /\/+$/;

/**
 * Returns true when the given hostname is a raw IP address (IPv4 or IPv6).
 * Used to distinguish "accessed via IP" from "accessed via domain name".
 */
function isIpAddress(hostname: string): boolean {
	if (IPV4_ADDRESS_REGEX.test(hostname)) return true;

	if (hostname === "::1" || hostname === "[::1]") return true;

	// Any other IPv6 literal arrives bracketed (e.g. [fd00::1]); treating it as
	// a domain produced an invalid api.* hostname.
	return hostname.startsWith("[") || hostname.includes(":");
}

/**
 * SDK URLs are built with `new URL(`${base}/v1/...`)`, which requires an
 * absolute base. A path prefix on an absolute base is kept (`https://host/rv`
 * → `https://host/rv/v1/...`); a relative value such as `/api` has no origin
 * and is rejected with an explicit error instead of failing later in the SDK.
 */
export function normalizeApiBaseUrl(value: string): string {
	try {
		const parsed = new URL(value);

		return parsed.toString().replace(TRAILING_SLASH_REGEX, "");
	} catch {
		throw new Error(
			`VITE_REELVAULT_API_URL must be an absolute URL (e.g. http://localhost:3030 or https://host/reelvault), got "${value}"`,
		);
	}
}

/**
 * Resolves the backend API URL dynamically:
 * - VITE_REELVAULT_API_URL, when set, must be absolute (see normalizeApiBaseUrl).
 * - If accessed via a proper domain name (e.g. rv.lan, rv.domena.pl), constructs
 *   `${protocol}//api.${hostname}` — so the API is always on the `api.*` subdomain.
 * - If accessed via localhost or a raw IP address, falls back to `hostname:3030`.
 */
function getEnvApiUrl(): string | undefined {
	try {
		const url = import.meta.env.VITE_REELVAULT_API_URL;
		if (url) return url;
	} catch {
		// import.meta may be unavailable outside Vite-backed runtimes — treat as unset.
	}

	return undefined;
}

/**
 * True when this page was served by the ReelVault server itself (the server
 * injects the marker into index.html). The API then lives on the same origin —
 * deterministic, unlike the api.*-subdomain / port-3030 heuristics, which miss
 * single-port hosting behind a reverse proxy.
 */
function isSameOriginHosting(): boolean {
	if (typeof document === "undefined") return false;

	return document.querySelector<HTMLMetaElement>('meta[name="reelvault-api-origin"]')?.content === "same-origin";
}

function computeReelVaultApiUrl(envUrl: string | undefined): string {
	if (typeof window !== "undefined") {
		// Single-port hosting: the server served this page, so it also serves /v1 here.
		if (isSameOriginHosting()) return window.location.origin;

		if (envUrl) {
			const absoluteEnvUrl = normalizeApiBaseUrl(envUrl);
			const parsed = new URL(absoluteEnvUrl);
			const isEnvLocalhost = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
			const isWindowLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
			const isWindowIp = isIpAddress(window.location.hostname);

			// Env points to a non-local host but browser is on localhost → keep env URL (dev override)
			if (!isEnvLocalhost && isWindowLocalhost) {
				return absoluteEnvUrl;
			}

			// Env points to localhost but browser is on a real host
			if (isEnvLocalhost && !isWindowLocalhost) {
				if (isWindowIp) {
					// IP-based access: use the same port as the env URL
					const port = parsed.port || "3030";

					return `${window.location.protocol}//${window.location.hostname}:${port}`;
				}

				// Domain-based access: use the api.* subdomain (standard HTTPS port)
				return `${window.location.protocol}//api.${window.location.hostname}`;
			}

			return absoluteEnvUrl;
		}

		// No env URL configured: derive the API URL from the current browser host.
		const hostname = window.location.hostname;
		const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";
		if (isLocalhost || isIpAddress(hostname)) {
			// localhost / raw IP → port-based fallback
			return `${window.location.protocol}//${hostname}:3030`;
		}

		// Proper domain (rv.lan, rv.domena.pl, …) → api subdomain
		return `${window.location.protocol}//api.${hostname}`;
	}

	return envUrl === undefined ? "http://localhost:3030" : normalizeApiBaseUrl(envUrl);
}

let cachedApiUrl:
	| {
			envUrl: string | undefined;
			window: unknown;
			document: unknown;
			protocol: string | undefined;
			hostname: string | undefined;
			origin: string | undefined;
			querySelector: unknown;
			value: string;
	  }
	| undefined;

function isLoopbackHostname(hostname: string): boolean {
	return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

/**
 * Refuses a non-loopback http API base on an https page: browsers block that
 * mixed content. Loopback (localhost/127.0.0.1/::1) is a potentially trustworthy
 * origin, so a local HTTPS page may still target the local API over http.
 */
function assertCompatibleApiProtocol(apiUrl: string, pageProtocol: string | undefined): void {
	if (pageProtocol !== "https:") return;

	let parsed: URL;
	try {
		parsed = new URL(apiUrl);
	} catch {
		return;
	}

	if (parsed.protocol === "http:" && !isLoopbackHostname(parsed.hostname)) {
		throw new Error(
			`VITE_REELVAULT_API_URL uses http:// on an https page; mixed content is blocked by the browser. Use an https:// address.`,
		);
	}
}

/**
 * Memoized on a fingerprint of every cheap input the computation reads (env
 * value, window/document identity, location fields, and the `querySelector`
 * function identity a test stub may swap). A computation that throws is
 * never cached, so the relative-env error stays thrown on every call until
 * the env changes. The same-origin meta marker is server-injected static
 * HTML, so one DOM query per document replaces one per resolution.
 */
export function getReelVaultApiUrl(): string {
	const envUrl = getEnvApiUrl();
	const windowObject = typeof window === "undefined" ? undefined : window;
	const documentObject = typeof document === "undefined" ? undefined : document;
	const location = windowObject?.location;
	const protocol = location?.protocol;
	const hostname = location?.hostname;
	const origin = location?.origin;
	// Read as a plain property: the reference is only compared for identity,
	// never called detached (the call in isSameOriginHosting keeps its receiver).
	const querySelector: unknown = documentObject === undefined ? undefined : Reflect.get(documentObject, "querySelector");

	if (
		cachedApiUrl &&
		cachedApiUrl.envUrl === envUrl &&
		cachedApiUrl.window === windowObject &&
		cachedApiUrl.document === documentObject &&
		cachedApiUrl.protocol === protocol &&
		cachedApiUrl.hostname === hostname &&
		cachedApiUrl.origin === origin &&
		cachedApiUrl.querySelector === querySelector
	) {
		return cachedApiUrl.value;
	}

	const value = computeReelVaultApiUrl(envUrl);
	assertCompatibleApiProtocol(value, protocol);

	cachedApiUrl = { envUrl, window: windowObject, document: documentObject, protocol, hostname, origin, querySelector, value };

	return value;
}

/**
 * Joins a server-relative API path onto the configured base, keeping an
 * absolute base's path prefix exactly like the SDK does for request URLs
 * (`https://host/api` + `/v1/images/x` → `https://host/api/v1/images/x`).
 */
export function resolveApiPath(path: string): string {
	return `${getReelVaultApiUrl().replace(TRAILING_SLASH_REGEX, "")}${path}`;
}

/**
 * Resolves a server-relative asset path (e.g. `/v1/images/<id>`) against the API
 * base, so it can be used directly as an <img> src. Absolute URLs (Dicebear,
 * data:, blob:) and protocol-relative URLs pass through unchanged.
 */
export function resolveApiAssetUrl(url: string | null | undefined): string | undefined {
	if (!url) return undefined;

	// Protocol-relative URLs already carry their own host; do not resolve them
	// against the API origin.
	if (url.startsWith("//")) return url;

	if (!url.startsWith("/")) return url;

	try {
		return new URL(resolveApiPath(url)).toString();
	} catch {
		// An invalid base must not break rendering; keep the original path.
		return url;
	}
}

const PLAYBACK_SESSION_PATH_REGEX = /\/playback-sessions\/(?!mine$)[^/]+$/;

/**
 * Keeps the final playback writes alive while the page is torn down.
 * The player sends the position save and the session release on pagehide/beforeunload,
 * where a plain fetch can be cancelled before it reaches the server. Only
 * PUT /me/playback-progress/<mediaFileId> and DELETE /playback-sessions/<id> are
 * affected; every other request is returned unchanged.
 */
export function withPlaybackProgressKeepalive(url: string, options: RequestInit): { url: string; options: RequestInit } {
	const method = options.method?.toUpperCase();
	if (method !== "PUT" && method !== "DELETE") return { url, options };

	let pathname: string;
	try {
		pathname = new URL(url, "http://localhost").pathname;
	} catch {
		pathname = url;
	}

	const isProgressWrite = method === "PUT" && pathname.includes("/me/playback-progress/");
	const isSessionRelease = method === "DELETE" && PLAYBACK_SESSION_PATH_REGEX.test(pathname);
	if (!(isProgressWrite || isSessionRelease)) return { url, options };

	return { url, options: { ...options, keepalive: true } };
}

/**
 * Transport for the SDK client (every endpoint is an SDK resource).
 * `no-cache` revalidates every read by ETag, so a write is visible at once, on older servers too,
 * and an unchanged body costs only a 304. The one deliberate bypass is the raw `/v1/me` auth
 * probe in `handleUnauthorized` below: it must not go through this fetcher (its 401 handling
 * is exactly what the probe serves, so routing the probe through it would recurse) nor the
 * SDK (whose error mapping would throw instead of returning the bare status to inspect).
 */
export const apiFetcher: Fetcher = async (url, init) => {
	const response = await fetch(url, {
		...init,
		credentials: "include",
		cache: "no-cache",
	});
	if (response.status === 401)
		detach(async () => {
			try {
				await handleUnauthorized(url);
			} catch {
				// The auth probe already fell through to the login redirect.
			}
		});

	return response;
};

export const reelvault = new ReelVaultClient({
	baseUrl: () => getReelVaultApiUrl(),
	credentials: "include",
	requestInterceptors: [withPlaybackProgressKeepalive],
	// The SDK owns transient-failure retries (network/timeout/5xx/429) with its
	// own backoff. The default of 3 multiplies with React Query's own retry into
	// up to ~8 attempts per request on flaky links; one SDK retry plus the
	// query-level predicate below keeps the total bounded while preserving the
	// transient-recovery behavior.
	maxRetries: 1,
	fetcher: apiFetcher,
});

let unauthorizedRedirecting = false;

/**
 * Mid-session session expiry: a 401 on a protected endpoint while a user was
 * believed signed in. Auth endpoints legitimately return 401 (login, `me` when
 * signed out) and public pages must not bounce, so those are excluded. The
 * router guard only runs on navigation — this covers background queries.
 */
async function handleUnauthorized(requestUrl: string): Promise<void> {
	if (typeof window === "undefined") return;

	let pathname: string;
	try {
		pathname = new URL(requestUrl, window.location.origin).pathname;
	} catch {
		return;
	}

	if (pathname.startsWith("/v1/auth/")) return;

	if (window.location.pathname.startsWith("/auth/")) return;

	const me = queryClient.getQueryData<{ user?: unknown }>(authKeys.me());
	if (me?.user == null) return;

	if (unauthorizedRedirecting) return;

	unauthorizedRedirecting = true;

	// A rotated session or a transient auth-cache miss can answer one request
	// with 401 while the session is still valid. Ask the auth endpoint before
	// throwing the whole profile away; a real expiry still redirects below.
	try {
		const response = await fetch(`${getReelVaultApiUrl()}/v1/me`, {
			credentials: "include",
			cache: "no-cache",
		});
		if (response.ok) {
			const payload: unknown = await response.json();
			if (typeof payload === "object" && payload !== null && "session" in payload && payload.session) {
				unauthorizedRedirecting = false;

				return;
			}
		}
	} catch {
		// Network failure falls through to the login screen, which offers retry.
	}

	queryClient.removeQueries({ queryKey: authKeys.me() });
	queryClient.removeQueries({ queryKey: viewerKeys.all });
	// Keep the page being viewed: sign-in returns the visitor there (validated
	// inside the builder) instead of always landing on the dashboard.
	const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
	window.location.assign(buildSessionExpiredLoginUrl(currentPath));
}
