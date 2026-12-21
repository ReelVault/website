import { COLLECTION_MIN_ITEMS, type CollectionsPageSearch, isCollectionSort } from "@/types/search-params";

import { parsePageParam } from "./-search-params";

/**
 * Query-string state of the collections page. Unknown values fall back to the
 * defaults (all titles, name A–Z, first page), so a stale or hand-edited URL stays usable.
 */
export function validateCollectionsSearch(search: Record<string, unknown>): CollectionsPageSearch {
	return {
		q: typeof search.q === "string" && search.q.trim() !== "" ? search.q : undefined,
		sort: isCollectionSort(search.sort) ? search.sort : undefined,
		minItems: COLLECTION_MIN_ITEMS.find((count) => String(count) === String(search.minItems)),
		page: parsePageParam(search.page, { pageSize: 12 }),
	};
}
