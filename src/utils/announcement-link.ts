/**
 * The admin API accepts only absolute http(s) destinations. Used for form
 * validation before a request, so unsafe schemes never reach the server.
 */
export function isValidAnnouncementLink(value: string): boolean {
	try {
		const url = new URL(value);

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
