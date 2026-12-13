import type {
	CatalogGroup,
	MetadataFilters,
	MetadataGrouping,
	MetadataListInclude,
	MetadataSorting,
	MetadataState,
	MetadataType,
	PaginatedResponse,
} from "@reelvault/sdk";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { type MetadataCardMetadata, metadataCardFields } from "../utils/fields";
import { fetchAllPages } from "../utils/query-helpers";
import { genreKeys, metadataKeys } from "../utils/query-keys";
import { usePruneSupersededQuery } from "./use-prune-superseded-query";

/** Group counts travel with the page; they cover the whole filtered result, not the loaded rows. Rows carry the profile `state` (`include=state`). */
export type LibraryMetadataResponse = PaginatedResponse<MetadataCardMetadata & { state?: MetadataState }> & {
	groups?: CatalogGroup[];
};

export type UseLibraryMetadataInfiniteFilters = MetadataFilters & MetadataSorting & MetadataGrouping;

export interface UseLibraryMetadataInfiniteOptions {
	limit?: number;
	filters?: UseLibraryMetadataInfiniteFilters;
}

/**
 * The filters an unfiltered library view sends; the route loaders prefetch page 1 under this key.
 * The explicit defaults mirror `useLibraryLogic` so the prefetch and the mounted grid share one key.
 */
export const DEFAULT_LIBRARY_FILTERS: UseLibraryMetadataInfiniteFilters = {
	sortBy: "title",
	sortOrder: "asc",
	groupBy: "none",
	foldersFirst: false,
	unwatchedFirst: false,
};

/**
 * A keyset cursor is only served for the ungrouped title order. Grouping,
 * folders-first and unwatched-first prepend a sort term the cursor cannot encode,
 * so those views keep offset paging.
 */
function usesCursorPaging(filters: UseLibraryMetadataInfiniteFilters): boolean {
	return (
		(filters.sortBy ?? "title") === "title" &&
		(filters.groupBy ?? "none") === "none" &&
		filters.foldersFirst !== true &&
		filters.unwatchedFirst !== true
	);
}

type LibraryPageParam = number | string | undefined;

/** The exact server request built from one page's filters (no client-side filtering). */
export function buildLibraryRequestParams(
	libraryId: string,
	type: MetadataType,
	page: number,
	limit: number,
	filters: UseLibraryMetadataInfiniteFilters,
	cursor?: string,
) {
	return {
		fields: metadataCardFields,
		include: ["state", "images", "genres", "rating"] satisfies MetadataListInclude[],
		// The library grid and list draw a poster per title, so the backdrops and logos stay on the server.
		imageTypes: "poster",
		// A cursor with page > 1 is a mode conflict on the server; page one is the cursor's first page.
		page: cursor === undefined ? page : 1,
		limit,
		type: filters.type ?? type,
		libraryIds: libraryId,
		q: filters.q,
		title: filters.title,
		startsWith: filters.startsWith,
		yearFrom: filters.yearFrom,
		yearTo: filters.yearTo,
		ratingFrom: filters.ratingFrom,
		ratingTo: filters.ratingTo,
		genreIds: filters.genreIds,
		minDurationMinutes: filters.minDurationMinutes,
		maxDurationMinutes: filters.maxDurationMinutes,
		watchedStatus: filters.watchedStatus,
		userRating: filters.userRating,
		decade: filters.decade,
		resolution: filters.resolution,
		audioLanguage: filters.audioLanguage,
		subtitleLanguage: filters.subtitleLanguage,
		addedFrom: filters.addedFrom,
		sortBy: filters.sortBy,
		sortOrder: filters.sortOrder,
		groupBy: filters.groupBy,
		foldersFirst: filters.foldersFirst,
		unwatchedFirst: filters.unwatchedFirst,
		...(cursor === undefined ? {} : { cursor }),
	};
}

/** Infinite-query options, exported so route loaders can prefetch page 1 into the same cache entry. */
export function libraryMetadataInfiniteQueryOptions(
	libraryId: string,
	type: MetadataType,
	options: UseLibraryMetadataInfiniteOptions = {},
) {
	const { limit = 40, filters = DEFAULT_LIBRARY_FILTERS } = options;
	const cursorPaging = usesCursorPaging(filters);

	return {
		queryKey: metadataKeys.library(libraryId, type, limit, filters),
		queryFn: async ({ pageParam }: { pageParam: LibraryPageParam }) => {
			const page = cursorPaging
				? await reelvault.metadata.getAll(
						buildLibraryRequestParams(libraryId, type, 1, limit, filters, typeof pageParam === "string" ? pageParam : undefined),
					)
				: await reelvault.metadata.getAll(
						buildLibraryRequestParams(libraryId, type, typeof pageParam === "number" ? pageParam : 1, limit, filters),
					);

			return page;
		},
		initialPageParam: cursorPaging ? undefined : 1,
		getNextPageParam: (lastPage: LibraryMetadataResponse): LibraryPageParam => {
			if (cursorPaging) return lastPage.nextCursor;

			return lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined;
		},
		staleTime: 1000 * 60 * 5,
		// Keep the loaded pages while a title is open, so back navigation restores the scroll on the full grid.
		gcTime: 1000 * 60 * 30,
	};
}

export function useLibraryMetadataInfinite(libraryId: string, type: MetadataType, options: UseLibraryMetadataInfiniteOptions = {}) {
	const queryOptions = libraryMetadataInfiniteQueryOptions(libraryId, type, options);
	// Each settled filter/sort step supersedes the previous combination's entry (30-min gc
	// would otherwise retain every intermediate step); the current one keeps its gc for back-nav.
	usePruneSupersededQuery(queryOptions.queryKey);

	return useInfiniteQuery(queryOptions);
}

/** Whole-result count from one server page — the bell shortcut never scans a loaded list. */
export function useNewIn7DaysCount({
	libraryId,
	type,
	addedFrom,
	enabled = true,
}: {
	libraryId: string;
	type: MetadataType;
	addedFrom: string;
	enabled?: boolean;
}) {
	return useQuery({
		queryKey: metadataKeys.newIn7DaysCount({ libraryId, type, addedFrom }),
		queryFn: () => reelvault.metadata.getAll(buildLibraryRequestParams(libraryId, type, 1, 1, { type, addedFrom })),
		select: (response) => response.total,
		enabled,
		staleTime: 1000 * 60,
	});
}

export function useLibraryGenres() {
	return useQuery({
		queryKey: genreKeys.list(),
		queryFn: () => fetchAllPages((page) => reelvault.genres.getAll({ limit: 100, page, sortBy: "name", sortOrder: "asc" })),
		staleTime: 1000 * 60 * 10,
	});
}
