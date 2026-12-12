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

	useEffect(() => {
		if (urlQ !== lastWrittenQ.current) {
			lastWrittenQ.current = urlQ;
			setInputQ(urlQ);
		}
	}, [urlQ]);

	const debouncedQ = useDebounce({ value: inputQ, delay: 500 });

	useEffect(() => {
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
	}, [debouncedQ, navigate, urlQ]);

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
