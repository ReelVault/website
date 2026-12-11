import type { HydratedWatchlistItem, WatchlistSorting } from "@reelvault/sdk";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import type { WatchlistPageSearch, WatchlistSort } from "@/types/search-params";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { watchlistFields } from "../utils/fields";
import { metadataKeys, watchlistKeys } from "../utils/query-keys";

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

// --- Batchowany status watchlisty ---
// Cards (library grid, rails, collections) mount at once and each
// pushes its id into a set; the first queryFn after a 25 ms window fires ONE request
// batched (GET /me/watchlist/statuses), and the result feeds every per-card
// queryFn. Result: 1 request for a full grid instead of N.

const BATCH_WINDOW_MS = 25;
const BATCH_MAX_IDS = 500;

let pendingStatusIds = new Set<string>();
let statusBatchPromise: Promise<Map<string, boolean>> | null = null;

/** Clears the module-level batch state on logout / profile switch. */
export function resetWatchlistBatch(): void {
	pendingStatusIds = new Set();
	statusBatchPromise = null;
}

async function fetchStatusBatch(ids: string[]): Promise<Map<string, boolean>> {
	if (ids.length === 0) return new Map();

	const response = await reelvault.me.getWatchlistStatuses(ids);

	return new Map(response.statuses.map((status) => [status.metadataId, status.inWatchlist]));
}

/** Chunk oversized batches instead of silently dropping the overflow (cards defaulted to false). */
async function fetchStatusBatches(ids: string[]): Promise<Map<string, boolean>> {
	const parts = await Promise.all(
		Array.from({ length: Math.ceil(ids.length / BATCH_MAX_IDS) }, (_, index) =>
			fetchStatusBatch(ids.slice(index * BATCH_MAX_IDS, (index + 1) * BATCH_MAX_IDS)),
		),
	);
	const merged = new Map<string, boolean>();
	for (const part of parts) {
		for (const [metadataId, inWatchlist] of part) merged.set(metadataId, inWatchlist);
	}

	return merged;
}

function scheduleStatusBatch(): Promise<Map<string, boolean>> {
	if (statusBatchPromise) return statusBatchPromise;

	statusBatchPromise = new Promise<Map<string, boolean>>((resolve) => {
		setTimeout(() => {
			const ids = [...pendingStatusIds];
			pendingStatusIds = new Set();
			statusBatchPromise = null;
			// Resolving with the inner promise adopts its state, so rejections keep
			// propagating to every waiter exactly as before.
			resolve(fetchStatusBatches(ids));
		}, BATCH_WINDOW_MS);
	});

	return statusBatchPromise;
}

export function useIsOnWatchlist(metadataId: string) {
	// Server-owned boolean (GET /me/watchlist/statuses batch / GET /me/watchlist/:id) —
	// fetching the whole watchlist and matching client-side misses items beyond the page limit.
	const query = useQuery({
		queryKey: watchlistKeys.status(metadataId),
		queryFn: async () => {
			pendingStatusIds.add(metadataId);
			const statuses = await scheduleStatusBatch();

			return { inWatchlist: statuses.get(metadataId) ?? false };
		},
		enabled: Boolean(metadataId),
		staleTime: 30_000,
		select: (response) => response.inWatchlist,
	});

	return {
		isOnWatchlist: query.data ?? false,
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
		mutationFn: ({ metadataId, inWatchlist }: WatchlistChange) =>
			inWatchlist ? reelvault.me.removeFromWatchlist(metadataId) : reelvault.me.addToWatchlist(metadataId),
		// Optimistic flip: the card heart reacts instantly; the server response is
		// the source of truth and a failure rolls the flip back (with a toast).
		onMutate: async ({ metadataId }) => {
			await queryClient.cancelQueries({ queryKey: watchlistKeys.status(metadataId) });

			const previous = queryClient.getQueryData<{ inWatchlist: boolean }>(watchlistKeys.status(metadataId));

			if (previous) {
				queryClient.setQueryData<{ inWatchlist: boolean }>(watchlistKeys.status(metadataId), {
					inWatchlist: !previous.inWatchlist,
				});
			}

			return { previous };
		},
		onSuccess: async (_, { metadataId }) => {
			await Promise.all([
				// Every filtered/sorted page and both type counts may contain the toggled title.
				queryClient.invalidateQueries({ queryKey: watchlistKeys.itemsAll() }),
				queryClient.invalidateQueries({ queryKey: watchlistKeys.countsAll() }),
				// The details view keeps userState.inWatchlist from the composite.
				queryClient.invalidateQueries({ queryKey: metadataKeys.detailsView(metadataId) }),
			]);
		},
		onError: (error, { metadataId }, context) => {
			if (context?.previous) {
				queryClient.setQueryData(watchlistKeys.status(metadataId), context.previous);
			}

			toastError(m.components_metadata_card_list_update_failed(), error);
		},
		onSettled: async (_, __, { metadataId }) => {
			// The server response wins over the optimistic flip either way.
			await queryClient.invalidateQueries({ queryKey: watchlistKeys.status(metadataId) });
		},
	});
}
