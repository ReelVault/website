import type { SearchResult, UniversalSearchFilters } from "@reelvault/sdk";
import { defineFields, type FieldsQuery } from "@reelvault/sdk/common/fields";

import { SEARCH_FILTER_TYPES } from "@/types/search-params";

/** One server page per view; the page size matches the search route default. */
export const SEARCH_PAGE_LIMIT = 24;

/**
 * Every kind the search page shows, named explicitly: without `types` the server
 * would also return keywords, which search no longer lists (they stay on their pages).
 */
export const ALL_SEARCH_TYPES = [...SEARCH_FILTER_TYPES, "episode"].join(",");

/** Only the fields the result cards render cross the wire. */
export const SEARCH_FIELDS = defineFields<SearchResult>()("type", "id", "title", "subtitle", "imagePath", "year");

/**
 * The SDK search filters with this view's paging pinned: `q` comes from the
 * contract, `page`/`limit` are always sent, and `fields` is the typed
 * projection above (the same shape `SearchClient.get` expects).
 */
export type UniversalSearchRequest<F extends string = typeof SEARCH_FIELDS> = Omit<UniversalSearchFilters, "fields" | "page" | "limit"> & {
	page: number;
	limit: number;
} & FieldsQuery<F>;

/** Builds the exact query object handed to `reelvault.search.get`. */
export function buildSearchRequest(q: string, types: string | undefined, page: number): UniversalSearchRequest {
	return { q: q.trim(), types: types ?? ALL_SEARCH_TYPES, page, limit: SEARCH_PAGE_LIMIT, fields: SEARCH_FIELDS };
}
