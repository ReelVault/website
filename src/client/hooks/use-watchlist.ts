import type { MetadataState } from "@reelvault/sdk";
import type { PlaylistItemsWithCardsResponse } from "@reelvault/sdk/client";
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import type { WatchlistPageSearch } from "@/types/search-params";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { metadataCardFields } from "../utils/fields";
import { mePlaybackKeys, metadataKeys, watchlistKeys } from "../utils/query-keys";
import { resetMetadataStateBatch } from "./metadata-state";
import { getTitleState, patchTitleState, restoreTitleState, useTitleStateQuery } from "./use-title-state";

// One page per request: filters and paging run in SQL. The server is the
// profile's system default list now (a playlist), so items come back in
// playlist order with each title's card hydrated in the same request.
export const WATCHLIST_PAGE_LIMIT = 48;

export function watchlistQueryParams(search: WatchlistPageSearch) {
	return {
		q: search.q && search.q.trim() !== "" ? search.q : undefined,
		type: search.type,
		page: search.page ?? 1,
		limit: WATCHLIST_PAGE_LIMIT,
	};
}

export const watchlistQueryOptions = (search: WatchlistPageSearch = {}) => {
	const params = watchlistQueryParams(search);

	return queryOptions({
		queryKey: watchlistKeys.items(params),
		queryFn: () => reelvault.playlists.listDefaultItems({ ...params, include: ["metadata"], fields: metadataCardFields }),
		placeholderData: keepPreviousData,
		staleTime: 1000 * 60 * 5,
		gcTime: 1000 * 60 * 30,
	});
};

export function useWatchlist(search: WatchlistPageSearch = {}) {
	const watchlistQuery = useQuery(watchlistQueryOptions(search));

	const watchlist: PlaylistItemsWithCardsResponse<typeof metadataCardFields> = watchlistQuery.data ?? {
		data: [],
		total: 0,
		page: 1,
		limit: WATCHLIST_PAGE_LIMIT,
		totalPages: 0,
		hasMore: false,
		hiddenCount: 0,
		counts: { movie: 0, tv_show: 0 },
	};
	const metadata = watchlist.data.flatMap((item) => (item.metadata ? [item.metadata] : []));

	return {
		watchlist,
		metadata,
		hasData: watchlistQuery.data !== undefined,
		isLoading: watchlistQuery.isLoading,
		error: watchlistQuery.error,
		refetch: async () => {
			await watchlistQuery.refetch();
		},
	};
}

/** Small count-only queries: the sidebar's type breakdown must not come from the loaded page. */
export function useWatchlistTypeCounts(q?: string) {
	const movies = useQuery({
		queryKey: watchlistKeys.count({ q, type: "movie" }),
		queryFn: () => reelvault.playlists.listDefaultItems({ q, type: "movie", limit: 1 }),
		select: (response) => response.total ?? 0,
		staleTime: 1000 * 60 * 5,
	});
	const series = useQuery({
		queryKey: watchlistKeys.count({ q, type: "tv_show" }),
		queryFn: () => reelvault.playlists.listDefaultItems({ q, type: "tv_show", limit: 1 }),
		select: (response) => response.total ?? 0,
		staleTime: 1000 * 60 * 5,
	});

	return { movies: movies.data ?? 0, series: series.data ?? 0 };
}

export type WatchlistItem = ReturnType<typeof useWatchlist>["metadata"][number];

// --- Default-list flag from the shared title-state batch ---
// Cards (library grid, rails, collections) mount at once and read their row
// from the one batch entry (see use-title-state.ts): one 25 ms window fires
// ONE `GET /metadata?include=state` request for default-list flags and watch
// statuses together. Result: 1 request and 1 cache entry for a full grid.

/** Clears the shared batch state on logout / profile switch. */
export function resetWatchlistBatch(): void {
	resetMetadataStateBatch();
}

export function useIsOnWatchlist(metadataId: string, state?: MetadataState) {
	// Server-owned boolean from the shared batch — fetching the whole default
	// list and matching client-side misses items beyond the page limit. `state`
	// seeds the first mount from the row the card already carries.
	const query = useTitleStateQuery(metadataId, state);

	return {
		isOnWatchlist: query.data?.inDefaultList ?? state?.inDefaultList ?? false,
		isLoading: query.isLoading,
		isError: query.isError && query.data === undefined,
	};
}

/** The title and the state it is in now; the server is told the state to reach, not asked to flip. */
interface WatchlistChange {
	metadataId: string;
	inWatchlist: boolean;
}

export function useWatchlistToggle() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({ metadataId, inWatchlist }: WatchlistChange) => {
			if (inWatchlist) await reelvault.playlists.deleteFromDefaultList(metadataId);
			else await reelvault.playlists.addToDefaultList(metadataId);
		},
		// Optimistic flip in the shared batch entry: the card heart reacts
		// instantly; the server response is the source of truth and a failure
		// rolls the flip back (with a toast).
		onMutate: async ({ metadataId }) => {
			await queryClient.cancelQueries({ queryKey: mePlaybackKeys.titleStates() });

			const current = getTitleState(queryClient, metadataId);
			const previous = current ? patchTitleState(queryClient, metadataId, { inDefaultList: !current.inDefaultList }) : undefined;

			return { previous };
		},
		onSuccess: async (_, { metadataId }) => {
			await Promise.all([
				// Every filtered page and both type counts may contain the toggled title.
				queryClient.invalidateQueries({ queryKey: watchlistKeys.itemsAll() }),
				queryClient.invalidateQueries({ queryKey: watchlistKeys.countsAll() }),
				// The details view keeps userState.inDefaultList from the composite.
				queryClient.invalidateQueries({ queryKey: metadataKeys.details(metadataId) }),
			]);
		},
		onError: (error, { metadataId }, context) => {
			if (context?.previous) {
				restoreTitleState(queryClient, metadataId, context.previous);
			}

			toastError(m.components_metadata_card_list_update_failed(), error);
		},
		onSettled: async () => {
			// The server response wins over the optimistic flip either way: the
			// shared batch entry refetches once for every mounted card.
			await queryClient.invalidateQueries({ queryKey: mePlaybackKeys.titleStates() });
		},
	});
}
