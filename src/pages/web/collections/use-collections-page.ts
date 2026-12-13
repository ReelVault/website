import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useCollections } from "@/client/hooks/use-collections";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import type { CollectionMinItems, CollectionSort } from "@/types/search-params";

/**
 * The search input is local state; the debounced copy writes ?q= (replace) and
 * feeds the request, so typing does not run a router transaction per keystroke.
 * Back/refresh restore from the URL and external changes resync the input.
 * Any filter change resets the page, because a later page may not exist
 * under the new filter.
 */
export function useCollectionsPage() {
	const search = useSearch({ from: "/_web/collections/" });
	const navigate = useNavigate({ from: "/collections/" });
	const urlQ = search.q ?? "";
	const [inputQ, setInputQ] = useState(urlQ);
	const lastWrittenQ = useRef(urlQ);

	useEffect(() => {
		if (urlQ !== lastWrittenQ.current) {
			lastWrittenQ.current = urlQ;
			setInputQ(urlQ);
		}
	}, [urlQ]);

	const debouncedQ = useDebounce({ value: inputQ, delay: 300 });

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

	const q = debouncedQ.trim() !== "" ? debouncedQ : undefined;
	const { data: collections, isLoading, isError, refetch } = useCollections({ ...search, q });

	const setQuery = setInputQ;
	const setSort = (value: CollectionSort) => {
		detach(navigate({ search: (prev) => ({ ...prev, sort: value === "name-asc" ? undefined : value, page: undefined }), replace: true }));
	};
	const setMinItems = (value: CollectionMinItems | undefined) => {
		detach(navigate({ search: (prev) => ({ ...prev, minItems: value, page: undefined }), replace: true }));
	};
	const clearFilters = () => {
		detach(navigate({ search: {}, replace: true }));
	};
	const setPage = (page: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }), resetScroll: false }));
	};

	return {
		collections,
		isLoading,
		isError,
		refetch,
		filters: {
			q: inputQ,
			sort: search.sort ?? "name-asc",
			minItems: search.minItems,
			hasFilters: search.q !== undefined || search.sort !== undefined || search.minItems !== undefined,
		},
		actions: { setQuery, setSort, setMinItems, setPage, clearFilters },
	};
}
