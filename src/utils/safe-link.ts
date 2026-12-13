const WHITESPACE = /\s/;

/** Whitespace anywhere, or a C0/DEL control character (\s covers the usual spaces; the loop covers the rest). */
function hasWhitespaceOrControl(value: string): boolean {
	if (WHITESPACE.test(value)) return true;

	for (const char of value) {
		const code = char.codePointAt(0) ?? 0;
		if (code < 0x20 || code === 0x7f) return true;
	}

	return false;
}

/**
 * A root-relative app path: exactly one leading `/`, then no protocol-relative
 * `//host`, backslashes, whitespace or control characters. Anything else
 * (absolute URLs, schemes like `javascript:`, relative paths) is refused, so
 * the value is safe to hand to the router as an internal destination.
 */
export function isInternalPath(value: string): boolean {
	const path = value.trim();
	if (path === "" || hasWhitespaceOrControl(path) || path.includes("\\")) return false;

	return path.startsWith("/") && !path.startsWith("//");
}

/** Absolute http(s) URL only — `javascript:`, `data:`, protocol-relative and malformed values are refused. */
export function isExternalHttpLink(value: string): boolean {
	const link = value.trim();
	if (link === "" || hasWhitespaceOrControl(link) || link.includes("\\")) return false;

	try {
		const url = new URL(link);

		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/** The trimmed value when it is an internal path, otherwise `undefined` (no destination). */
export function safeInternalPath(value: string | null | undefined): string | undefined {
	if (value === null || value === undefined) return undefined;

	const path = value.trim();

	return isInternalPath(path) ? path : undefined;
}

/**
 * Safe `href` for a URL that arrived in a DTO: a root-relative app path or an
 * absolute http(s) URL, trimmed; anything else (`javascript:`, `data:`,
 * protocol-relative, malformed) becomes `undefined` so the caller renders no
 * link at all. The internal case matters because some server URLs are
 * app-relative paths (for example a subtitle's content URL).
 */
export function safeExternalHref(value: string | null | undefined): string | undefined {
	if (value === null || value === undefined) return undefined;

	const internal = safeInternalPath(value);
	if (internal !== undefined) return internal;

	return isExternalHttpLink(value) ? value.trim() : undefined;
}

/**
 * Login URL for an expired/revoked session: the translated notice (`reason`)
 * plus the page the visitor was on as a validated `redirect`, so sign-in
 * returns them there. A non-internal current path is dropped, never echoed.
 */
export function buildSessionExpiredLoginUrl(currentPath: string): string {
	const params = new URLSearchParams({ reason: "session_expired" });
	const redirect = safeInternalPath(currentPath);
	if (redirect !== undefined) params.set("redirect", redirect);

	return `/auth/login?${params.toString()}`;
}
