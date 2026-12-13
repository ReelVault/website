import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useWatchlist, useWatchlistTypeCounts } from "@/client/hooks/use-watchlist";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { isWatchlistSort, type WATCHLIST_TYPES, type WatchlistPageSearch, type WatchlistSort } from "@/types/search-params";

/** The tab value includes `all`, which the URL omits. */
export type WatchlistTypeFilter = "all" | (typeof WATCHLIST_TYPES)[number];

/**
 * The search input is local state; the debounced copy writes ?q= (replace) and
 * feeds the query, so typing does not run a router transaction per keystroke.
 * Back/refresh restore from the URL and external changes resync the input.
 * Filter changes reset the page because a later page may no longer exist
 * under the new query.
 */
export function useWatchlistPage() {
	const search = useSearch({ from: "/_web/watchlist" });
	const navigate = useNavigate({ from: "/watchlist" });
	const urlQ = search.q ?? "";
	const [inputQ, setInputQ] = useState(urlQ);
	const lastWrittenQ = useRef(urlQ);
	// Bumped by the resync effect in the same batch as setInputQ: the commit
	// carrying an external value primes the debounced copy with it, so the
	// results follow the URL immediately instead of trailing the debounce.
	const [resyncPrimeKey, setResyncPrimeKey] = useState(0);
	// Set by the resync effect and consumed by the write-back effect below
	// in the same commit: that commit still renders the pre-resync input,
	// so its write-back must stand down instead of reverting the URL.
	const resyncPending = useRef(false);

	useEffect(() => {
		if (urlQ !== lastWrittenQ.current) {
			lastWrittenQ.current = urlQ;
			setResyncPrimeKey((key) => key + 1);
			resyncPending.current = true;
			setInputQ(urlQ);
		}
	}, [urlQ]);

	const debouncedQ = useDebounce({ value: inputQ, delay: 500, primeKey: resyncPrimeKey });

	useEffect(() => {
		if (resyncPending.current) {
			resyncPending.current = false;

			return;
		}

		// Only a settled debounced value may write: while it still trails the
		// input, writing it would revert an external URL change.
		if (debouncedQ !== inputQ) return;

		const next = debouncedQ.trim() !== "" ? debouncedQ : undefined;
		if (next !== (urlQ || undefined)) {
			lastWrittenQ.current = next ?? "";
			detach(
				navigate({
					search: (prev) => ({ ...prev, q: next, page: undefined }),
					replace: true,
					resetScroll: false,
				}),
			);
		}
	}, [debouncedQ, inputQ, navigate, urlQ]);

	const setQuery = setInputQ;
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
	const sort = isWatchlistSort(search.sort) ? search.sort : "added";

	return {
		...list,
		counts,
		filters: {
			q: inputQ,
			type,
			sort,
			page: list.watchlist.page,
			total: list.watchlist.total,
			totalPages: list.watchlist.totalPages,
		},
		actions: { setQuery, setType, setSort, setPage },
	};
}
