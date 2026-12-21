import { isWatchlistSort, WATCHLIST_TYPES, type WatchlistPageSearch } from "@/types/search-params";

import { parsePageParam } from "./-search-params";

function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
	return typeof value === "string" && values.some((candidate) => candidate === value);
}

/**
 * Query-string state of the watchlist page. Unknown values fall back to the defaults
 * (no type filter, `added` sort, first page), so a stale or hand-edited URL stays usable.
 */
export function validateWatchlistSearch(search: Record<string, unknown>): WatchlistPageSearch {
	return {
		q: typeof search.q === "string" && search.q.trim() !== "" ? search.q : undefined,
		type: isOneOf(WATCHLIST_TYPES, search.type) ? search.type : undefined,
		sort: isWatchlistSort(search.sort) ? search.sort : undefined,
		page: parsePageParam(search.page, { pageSize: 48 }),
	};
}
