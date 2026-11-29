const WHITESPACE = /\s/;

/**
 * Matches the server's link rule: an absolute http(s) URL or a root-relative
 * path with exactly one leading slash. Protocol-relative `//host`, backslashes,
 * whitespace and other schemes are refused before they reach the API.
 */
export function isValidAnnouncementLink(value: string): boolean {
	const link = value.trim();
	if (link === "" || WHITESPACE.test(link) || link.includes("\\")) return false;
	if (link.startsWith("/")) return !link.startsWith("//");

	try {
		const url = new URL(link);

		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

export interface AnnouncementLink {
	/** Same-origin links become a router path; external links keep the absolute URL. */
	href: string;
	external: boolean;
}

/**
 * Only http(s) destinations may become a clickable banner link. Relative paths
 * are resolved against the app origin and rendered as internal links; anything
 * else (javascript:, data:, malformed URLs) is dropped before it reaches JSX.
 */
export function safeAnnouncementLink(link: string | undefined, origin: string): AnnouncementLink | null {
	if (!link) return null;

	try {
		const url = new URL(link, origin);
		if (url.protocol !== "http:" && url.protocol !== "https:") return null;

		const external = url.origin !== origin;

		return {
			href: external ? url.href : `${url.pathname}${url.search}${url.hash}`,
			external,
		};
	} catch {
		return null;
	}
}
