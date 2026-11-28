import { useNavigate, useSearch } from "@tanstack/react-router";
import { useWatchlist, useWatchlistTypeCounts } from "@/client/hooks/use-watchlist";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import type { WATCHLIST_SORTS, WATCHLIST_TYPES, WatchlistPageSearch } from "@/types/search-params";

/** The tab value includes `all`, which the URL omits. */
export type WatchlistTypeFilter = "all" | (typeof WATCHLIST_TYPES)[number];
export type WatchlistSort = (typeof WATCHLIST_SORTS)[number];

/**
 * The URL is the source of truth: typing rewrites ?q= (replace), and the query
 * fires on the debounced copy, so Back and refresh restore both. Filter changes
 * reset the page because a later page may no longer exist under the new query.
 */
export function useWatchlistPage() {
	const search = useSearch({ from: "/_web/watchlist" });
	const navigate = useNavigate({ from: "/watchlist" });
	const debouncedQ = useDebounce({ value: search.q ?? "", delay: 500 });

	const setQuery = (value: string) => {
		detach(
			navigate({
				search: (prev) => ({ ...prev, q: value.trim() !== "" ? value : undefined, page: undefined }),
				replace: true,
				resetScroll: false,
			}),
		);
	};
	const setType = (value: WatchlistTypeFilter) => {
		detach(navigate({ search: (prev) => ({ ...prev, type: value === "all" ? undefined : value, page: undefined }), replace: true }));
	};
	const setSort = (value: WatchlistSort) => {
		detach(navigate({ search: (prev) => ({ ...prev, sort: value === "added" ? undefined : value, page: undefined }), replace: true }));
	};
	const setPage = (page: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }), resetScroll: false }));
	};

	const q = debouncedQ.trim() !== "" ? debouncedQ : undefined;
	const querySearch: WatchlistPageSearch = { ...search, q };
	const list = useWatchlist(querySearch);
	const counts = useWatchlistTypeCounts(q);
	const type: WatchlistTypeFilter = search.type === "movie" || search.type === "tv_show" ? search.type : "all";
	const sort: WatchlistSort = search.sort === "updated" ? "updated" : "added";

	return {
		...list,
		counts,
		filters: {
			q: search.q ?? "",
			type,
			sort,
			page: list.watchlist.page,
			total: list.watchlist.total,
			totalPages: list.watchlist.totalPages,
		},
		actions: { setQuery, setType, setSort, setPage },
	};
}
