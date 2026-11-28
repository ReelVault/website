import type { UniversalSearchFilters } from "@reelvault/sdk";

/** One server page per view; the page size matches the search route default. */
export const SEARCH_PAGE_LIMIT = 24;

/** Only the fields the result cards render cross the wire. */
export const SEARCH_FIELDS = "type,id,title,subtitle,imagePath,year";

export interface UniversalSearchRequest extends UniversalSearchFilters {
	q: string;
	page: number;
	limit: number;
	fields: string;
}

/** Builds the exact query object handed to `reelvault.search.get`. */
export function buildSearchRequest(q: string, types: string | undefined, page: number): UniversalSearchRequest {
	return { q: q.trim(), ...(types === undefined ? {} : { types }), page, limit: SEARCH_PAGE_LIMIT, fields: SEARCH_FIELDS };
}
