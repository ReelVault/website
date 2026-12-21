import { useNavigate, useSearch } from "@tanstack/react-router";

import { useCollections } from "@/client/hooks/use-collections";
import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { detach } from "@/lib/detach";
import type { CollectionMinItems, CollectionSort } from "@/types/search-params";

/**
 * The URL owns ?q=: typing navigates (replace) at once and only the debounced
 * URL value feeds the request. Any filter change resets the page, because a
 * later page may not exist under the new filter.
 */
export function useCollectionsPage() {
	const search = useSearch({ from: "/_web/collections/" });
	const navigate = useNavigate({ from: "/collections/" });
	const {
		debouncedValue: debouncedQ,
		inputValue: inputQ,
		setInputValue: setQuery,
	} = useDebouncedSearchParam({
		delay: 300,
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

	const q = debouncedQ.trim() !== "" ? debouncedQ : undefined;
	const { data: collections, isLoading, isError, refetch } = useCollections({ ...search, q });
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
