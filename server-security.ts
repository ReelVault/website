/**
 * Security headers and forwarded-proto handling for the standalone server
 * (`server.ts`). The SPA policy mirrors the ReelVault server's web UI policy
 * (`webUiContentSecurityPolicy`): self-hosted scripts and styles, no framing,
 * no objects. Standalone cannot read the server's plugin CSP declarations or
 * cast setting, so images and frames allow any https origin (plugin artwork
 * and video embeds) and the Cast sender script host is allowed.
 */
// Owner decision (V-117 07-F-07): Google's Cast sender script is a fixed gstatic
// URL whose contents change server-side, so SRI cannot be pinned. Accept the host
// in CSP only; the app never loads any other third-party script.
const CAST_SENDER_SCRIPT_SOURCE = "https://www.gstatic.com";
const HSTS_MAX_AGE_SECONDS = 31_536_000;
const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";
/**
 * Search engines and AI crawlers must not index the self-hosted UI: it is
 * reachable by its exact address only. index.html carries the same directives
 * in its robots meta tag and public/robots.txt disallows every crawler.
 */
export const NOINDEX_DIRECTIVES = "noindex, nofollow, noarchive, nosnippet, noimageindex";

const WEB_UI_CSP = [
	"default-src 'self'",
	`script-src 'self' ${CAST_SENDER_SCRIPT_SOURCE}`,
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: blob: https://api.dicebear.com https:",
	"media-src 'self' blob:",
	"font-src 'self'",
	"connect-src 'self'",
	"worker-src 'self' blob:",
	"frame-src 'self' https:",
	"frame-ancestors 'none'",
	"base-uri 'self'",
	"object-src 'none'",
	"form-action 'self'",
].join("; ");

/**
 * Vite dev server policy: same restrictions as the production SPA, plus the
 * inline module preamble React Refresh injects and the dev API/HMR origins.
 */
function buildDevContentSecurityPolicy(apiOrigin: string): string {
	return [
		"default-src 'self'",
		"script-src 'self' 'unsafe-inline'",
		"style-src 'self' 'unsafe-inline'",
		`img-src 'self' data: blob: https://api.dicebear.com ${apiOrigin}`,
		`media-src 'self' blob: ${apiOrigin}`,
		"font-src 'self'",
		`connect-src 'self' ws: wss: ${apiOrigin}`,
		"worker-src 'self' blob:",
		"frame-src 'self' https:",
		"frame-ancestors 'none'",
		"base-uri 'self'",
		"object-src 'none'",
		"form-action 'self'",
	].join("; ");
}

/** Keeps an incoming proxy's X-Forwarded-Proto; falls back to this server's own scheme. */
export function forwardedProtoFor(request: Request, ownProtocol: string): string {
	const existing = request.headers.get("x-forwarded-proto")?.trim();
	if (existing) return existing;

	return ownProtocol;
}

/** True when the request reached us (or the proxy in front of us) over HTTPS. */
function isHttpsRequest(request: Request, ownProtocol: string): boolean {
	if (ownProtocol === "https") return true;

	const forwarded = forwardedProtoFor(request, ownProtocol);
	const lastHop = forwarded
		.slice(forwarded.lastIndexOf(",") + 1)
		.trim()
		.toLowerCase();

	return lastHop === "https";
}

export function devSecurityHeaders(apiOrigin: string): Record<string, string> {
	return {
		"Content-Security-Policy": buildDevContentSecurityPolicy(apiOrigin),
		"X-Content-Type-Options": "nosniff",
		"X-Frame-Options": "DENY",
		"Referrer-Policy": "no-referrer",
		"Permissions-Policy": PERMISSIONS_POLICY,
		"X-Robots-Tag": NOINDEX_DIRECTIVES,
	};
}

/**
 * Adds the no-index header to a response that does not go through the SPA
 * headers: proxied API replies and the server's own error responses.
 */
export function withNoIndexHeader(response: Response): Response {
	const headers = new Headers(response.headers);
	headers.set("X-Robots-Tag", NOINDEX_DIRECTIVES);

	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** Adds the SPA security headers to a response served by `server.ts`. */
export function withSpaSecurityHeaders(request: Request, response: Response, ownProtocol: string): Response {
	const headers = new Headers(response.headers);
	headers.set("Content-Security-Policy", WEB_UI_CSP);
	headers.set("X-Content-Type-Options", "nosniff");
	headers.set("X-Frame-Options", "DENY");
	headers.set("Referrer-Policy", "no-referrer");
	headers.set("Permissions-Policy", PERMISSIONS_POLICY);
	headers.set("X-Robots-Tag", NOINDEX_DIRECTIVES);
	if (isHttpsRequest(request, ownProtocol)) {
		headers.set("Strict-Transport-Security", `max-age=${HSTS_MAX_AGE_SECONDS}`);
	}

	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
