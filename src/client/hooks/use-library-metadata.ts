import type {
	MetadataFilters,
	MetadataSorting,
	MetadataType,
	MetadataWithRelation,
	PaginatedResponse,
	RequireFields,
} from "@reelvault/sdk";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { CatalogMediaFilters } from "../../utils/catalog-filters";
import { reelvault } from "../client";
import { metadataCardFields } from "../utils/fields";
import { genreKeys, metadataKeys } from "../utils/query-keys";

export type LibraryMetadataResponse = PaginatedResponse<RequireFields<MetadataWithRelation, typeof metadataCardFields>>;

export type UseLibraryMetadataInfiniteFilters = MetadataFilters & MetadataSorting & CatalogMediaFilters;

export interface UseLibraryMetadataInfiniteOptions {
	limit?: number;
	filters?: UseLibraryMetadataInfiniteFilters;
}

/** The filters an unfiltered library view sends; the route loaders prefetch page 1 under this key. */
export const DEFAULT_LIBRARY_FILTERS: UseLibraryMetadataInfiniteFilters = { sortBy: "title", sortOrder: "asc" };

/** The exact server request built from one page's filters (no client-side filtering). */
export function buildLibraryRequestParams(
	libraryId: string,
	type: MetadataType,
	page: number,
	limit: number,
	filters: UseLibraryMetadataInfiniteFilters,
) {
	return {
		fields: metadataCardFields,
		page,
		limit,
		type: filters.type ?? type,
		libraryIds: libraryId,
		title: filters.title,
		startsWith: filters.startsWith,
		yearFrom: filters.yearFrom,
		yearTo: filters.yearTo,
		genreIds: filters.genreIds,
		minDurationMinutes: filters.minDurationMinutes,
		maxDurationMinutes: filters.maxDurationMinutes,
		watchedStatus: filters.watchedStatus,
		userRating: filters.userRating,
		decade: filters.decade,
		resolution: filters.resolution,
		audioLanguage: filters.audioLanguage,
		subtitleLanguage: filters.subtitleLanguage,
		sortBy: filters.sortBy,
		sortOrder: filters.sortOrder,
	};
}

/** Infinite-query options, exported so route loaders can prefetch page 1 into the same cache entry. */
export function libraryMetadataInfiniteQueryOptions(
	libraryId: string,
	type: MetadataType,
	options: UseLibraryMetadataInfiniteOptions = {},
) {
	const { limit = 40, filters = DEFAULT_LIBRARY_FILTERS } = options;

	return {
		queryKey: metadataKeys.library(libraryId, type, limit, filters),
		queryFn: async ({ pageParam }: { pageParam: number }) =>
			await reelvault.metadata.getAll(buildLibraryRequestParams(libraryId, type, pageParam, limit, filters)),
		initialPageParam: 1,
		getNextPageParam: (lastPage: LibraryMetadataResponse) => (lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined),
		staleTime: 1000 * 60 * 5,
	};
}

export function useLibraryMetadataInfinite(libraryId: string, type: MetadataType, options: UseLibraryMetadataInfiniteOptions = {}) {
	return useInfiniteQuery(libraryMetadataInfiniteQueryOptions(libraryId, type, options));
}

export function useLibraryGenres() {
	return useQuery({
		queryKey: genreKeys.list(),
		queryFn: () => reelvault.genres.getAll({ limit: 100, sortBy: "name", sortOrder: "asc" }),
		staleTime: 1000 * 60 * 10,
	});
}
