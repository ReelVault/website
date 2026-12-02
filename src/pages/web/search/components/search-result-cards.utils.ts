import type { SearchResult } from "@reelvault/sdk";
import { resolveApiAssetUrl } from "@/client/client";

/** The server sends a card-ready path (`/v1/images/<id>`); resolve it against the API origin. */
export function searchResultImage(item: SearchResult): string | undefined {
	return resolveApiAssetUrl(item.imagePath);
}

/** Cards show both pieces of card data when present, without a client-side date parser. */
export function searchResultSubtitle(item: SearchResult): string | undefined {
	if (item.subtitle !== undefined && item.year !== undefined) return `${item.subtitle} · ${item.year}`;

	return item.subtitle ?? (item.year === undefined ? undefined : String(item.year));
}
