import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";

import type { CollectionSort, CollectionsPageSearch } from "@/types/search-params";

import { reelvault } from "../client";
import { collectionListFields, collectionWithImagesFields } from "../utils/fields";
import { collectionKeys } from "../utils/query-keys";

const COLLECTIONS_PAGE_LIMIT = 12;

/** Every URL sort maps to a server sort key and direction. */
const COLLECTION_SORT_PARAMS = {
	"name-asc": { sortBy: "name", sortOrder: "asc" },
	"name-desc": { sortBy: "name", sortOrder: "desc" },
	newest: { sortBy: "createdAt", sortOrder: "desc" },
} satisfies Record<CollectionSort, { sortBy: "name" | "createdAt"; sortOrder: "asc" | "desc" }>;

/** Search, title-count filter, sort and paging all run on the server; the page is one request. */
export function collectionsQueryParams(search: CollectionsPageSearch) {
	const { sortBy, sortOrder } = COLLECTION_SORT_PARAMS[search.sort ?? "name-asc"];
	const name = search.q?.trim() ?? "";

	return {
		name: name === "" ? undefined : name,
		minItems: search.minItems,
		sortBy,
		sortOrder,
		page: search.page ?? 1,
		limit: COLLECTIONS_PAGE_LIMIT,
	};
}

export const collectionsPageQueryOptions = (search: CollectionsPageSearch = {}) => {
	const params = collectionsQueryParams(search);

	return {
		queryKey: collectionKeys.list(params),
		queryFn: async () =>
			await reelvault.collections.list({
				...params,
				fields: collectionListFields,
			}),
		staleTime: 1000 * 60 * 120,
		placeholderData: keepPreviousData,
	};
};

export function useCollections(search: CollectionsPageSearch = {}) {
	return useQuery(collectionsPageQueryOptions(search));
}

export const collectionDetailsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: collectionKeys.detail(id),
		queryFn: () => reelvault.collections.get(id, { fields: collectionWithImagesFields, include: ["images"] }),
		enabled: Boolean(id),
		staleTime: 1000 * 60 * 120,
	});

export function useCollectionDetails(id: string, options?: { enabled?: boolean }) {
	return useQuery({
		...collectionDetailsQueryOptions(id),
		enabled: (options?.enabled ?? true) && Boolean(id),
	});
}
