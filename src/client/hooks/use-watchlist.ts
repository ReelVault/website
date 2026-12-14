import type { HydratedWatchlistItem, MetadataState, WatchlistSorting } from "@reelvault/sdk";
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import type { WatchlistPageSearch, WatchlistSort } from "@/types/search-params";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { watchlistFields } from "../utils/fields";
import { mePlaybackKeys, metadataKeys, watchlistKeys } from "../utils/query-keys";
import { resetMetadataStateBatch } from "./metadata-state";
import { getTitleState, patchTitleState, restoreTitleState, useTitleStateQuery } from "./use-title-state";

// One page per request: filters, sorting and paging all run in SQL. The server
// hydrates each item's metadata card, so a page still costs a single request.
export const WATCHLIST_PAGE_LIMIT = 48;

/** Every URL sort maps to a server sort key and direction (titles A–Z, everything else newest first). */
const WATCHLIST_SORT_PARAMS = {
	added: { sortBy: "createdAt", sortOrder: "desc" },
	updated: { sortBy: "updatedAt", sortOrder: "desc" },
	title: { sortBy: "title", sortOrder: "asc" },
	year: { sortBy: "year", sortOrder: "desc" },
	releaseDate: { sortBy: "releaseDate", sortOrder: "desc" },
} satisfies Record<
	WatchlistSort,
	{ sortBy: NonNullable<WatchlistSorting["sortBy"]>; sortOrder: NonNullable<WatchlistSorting["sortOrder"]> }
>;

export function watchlistQueryParams(search: WatchlistPageSearch) {
	const { sortBy, sortOrder } = WATCHLIST_SORT_PARAMS[search.sort ?? "added"];

	return {
		q: search.q && search.q.trim() !== "" ? search.q : undefined,
		type: search.type,
		sortBy,
		sortOrder,
		page: search.page ?? 1,
		limit: WATCHLIST_PAGE_LIMIT,
	};
}

export const watchlistQueryOptions = (search: WatchlistPageSearch = {}) => {
	const params = watchlistQueryParams(search);

	return queryOptions({
		queryKey: watchlistKeys.items(params),
		queryFn: () => reelvault.me.getWatchlist({ ...params, fields: watchlistFields, hydrate: true }),
		placeholderData: keepPreviousData,
		staleTime: 1000 * 60 * 5,
		gcTime: 1000 * 60 * 30,
	});
};

export function useWatchlist(search: WatchlistPageSearch = {}) {
	const watchlistQuery = useQuery(watchlistQueryOptions(search));

	const watchlist = watchlistQuery.data ?? {
		data: [] as HydratedWatchlistItem[],
		total: 0,
		page: 1,
		limit: WATCHLIST_PAGE_LIMIT,
		totalPages: 0,
	};
	const metadata = watchlist.data.map((item) => item.metadata);

	return {
		watchlist,
		metadata,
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
		queryFn: () => reelvault.me.getWatchlist({ q, type: "movie", fields: "id", limit: 1 }),
		select: (response) => response.total,
		staleTime: 1000 * 60 * 5,
	});
	const series = useQuery({
		queryKey: watchlistKeys.count({ q, type: "tv_show" }),
		queryFn: () => reelvault.me.getWatchlist({ q, type: "tv_show", fields: "id", limit: 1 }),
		select: (response) => response.total,
		staleTime: 1000 * 60 * 5,
	});

	return { movies: movies.data ?? 0, series: series.data ?? 0 };
}

export type WatchlistItem = ReturnType<typeof useWatchlist>["metadata"][number];

// --- Watchlist flag from the shared title-state batch ---
// Cards (library grid, rails, collections) mount at once and read their row
// from the one batch entry (see use-title-state.ts): one 25 ms window fires
// ONE `GET /metadata?include=state` request for watchlist flags and watch
// statuses together. Result: 1 request and 1 cache entry for a full grid.

/** Clears the shared batch state on logout / profile switch. */
export function resetWatchlistBatch(): void {
	resetMetadataStateBatch();
}

export function useIsOnWatchlist(metadataId: string, state?: MetadataState) {
	// Server-owned boolean from the shared batch — fetching the whole watchlist
	// and matching client-side misses items beyond the page limit. `state`
	// seeds the first mount from the row the card already carries.
	const query = useTitleStateQuery(metadataId, state);

	return {
		isOnWatchlist: query.data?.inWatchlist ?? state?.inWatchlist ?? false,
		isLoading: query.isLoading,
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
			if (inWatchlist) await reelvault.me.removeFromWatchlist(metadataId);
			else await reelvault.me.addToWatchlist(metadataId);
		},
		// Optimistic flip in the shared batch entry: the card heart reacts
		// instantly; the server response is the source of truth and a failure
		// rolls the flip back (with a toast).
		onMutate: async ({ metadataId }) => {
			await queryClient.cancelQueries({ queryKey: mePlaybackKeys.titleStates() });

			const current = getTitleState(queryClient, metadataId);
			const previous = current ? patchTitleState(queryClient, metadataId, { inWatchlist: !current.inWatchlist }) : undefined;

			return { previous };
		},
		onSuccess: async (_, { metadataId }) => {
			await Promise.all([
				// Every filtered/sorted page and both type counts may contain the toggled title.
				queryClient.invalidateQueries({ queryKey: watchlistKeys.itemsAll() }),
				queryClient.invalidateQueries({ queryKey: watchlistKeys.countsAll() }),
				// The details view keeps userState.inWatchlist from the composite.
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
