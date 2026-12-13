import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useUniversalSearch } from "@/client/hooks/use-universal-search";
import { buildSearchRequest } from "@/client/utils/search-request";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";

/**
 * The input owns the in-flight query text locally; the URL's `q` (and the
 * server request) follow the 500 ms debounced copy, so typing does not run a
 * router transaction per keystroke. Changing either the settled query or the
 * type drops `page`, because the old page may no longer exist. External URL
 * changes (Back/forward, palette jump) resync the local text.
 */
export function useSearchPage() {
	const search = useSearch({ from: "/_web/search" });
	const navigate = useNavigate({ from: "/search" });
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

	const page = search.page ?? 1;
	const request = buildSearchRequest(debouncedQ, search.types, page);
	const result = useUniversalSearch(request);

	const setQuery = setInputQ;

	const setTypes = (types: string | undefined) => {
		detach(navigate({ search: (prev) => ({ ...prev, types, page: undefined }), replace: true, resetScroll: false }));
	};

	const setPage = (nextPage: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: nextPage > 1 ? nextPage : undefined }), resetScroll: false }));
	};

	return {
		query: inputQ,
		types: search.types,
		...result,
		actions: { setQuery, setTypes, setPage },
	};
}
