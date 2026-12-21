import { useNavigate, useSearch } from "@tanstack/react-router";

import { useWatchlist } from "@/client/hooks/use-watchlist";
import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { detach } from "@/lib/detach";
import { isWatchlistSort, type WATCHLIST_TYPES, type WatchlistPageSearch, type WatchlistSort } from "@/types/search-params";

/** The tab value includes `all`, which the URL omits. */
export type WatchlistTypeFilter = "all" | (typeof WATCHLIST_TYPES)[number];

/**
 * The URL owns ?q=: typing navigates (replace) at once and only the debounced
 * URL value feeds the query. Filter changes reset the page because a later
 * page may no longer exist under the new query.
 */
export function useWatchlistPage() {
	const search = useSearch({ from: "/_web/watchlist" });
	const navigate = useNavigate({ from: "/watchlist" });
	const {
		debouncedValue: debouncedQ,
		inputValue: inputQ,
		setInputValue: setQuery,
	} = useDebouncedSearchParam({
		delay: 500,
		onChange: (q) =>
			detach(
				navigate({
					search: (prev) => ({ ...prev, q, page: undefined }),
					replace: true,
					resetScroll: false,
				}),
			),
		value: search.q ?? "",
	});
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
	// The page envelope counts every filtered title per type, independent of the active type tab.
	const counts = { movies: list.watchlist.counts.movie, series: list.watchlist.counts.tv_show };
	const type: WatchlistTypeFilter = search.type === "movie" || search.type === "tv_show" ? search.type : "all";
	const sort = isWatchlistSort(search.sort) ? search.sort : "added";

	return {
		...list,
		counts,
		filters: {
			q: inputQ,
			type,
			sort,
			page: list.watchlist.page,
			total: list.watchlist.total ?? list.metadata.length,
			totalPages: list.watchlist.totalPages,
		},
		actions: { setQuery, setType, setSort, setPage },
	};
}
