import type { SearchResult } from "@reelvault/sdk";

import { resolveApiAssetUrl } from "@/client/client";

/** The server sends a card-ready path (`/v1/images/<id>`); resolve it against the API origin. */
export function searchResultImage(item: SearchResult): string | undefined {
	return resolveApiAssetUrl(item.imagePath);
}

/**
 * Cards show both pieces of card data when present, without a client-side date parser. The year is not
 * appended when the subtitle already contains it, so a subtitle of "2024" does not read "2024 · 2024".
 */
export function searchResultSubtitle(item: SearchResult): string | undefined {
	if (item.subtitle === undefined) return item.year === undefined ? undefined : String(item.year);
	if (item.year === undefined || item.subtitle.includes(String(item.year))) return item.subtitle;

	return `${item.subtitle} · ${item.year}`;
}
