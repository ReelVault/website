import { useNavigate, useSearch } from "@tanstack/react-router";
import { useCollections } from "@/client/hooks/use-collections";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import type { CollectionMinItems, CollectionSort } from "@/types/search-params";

/**
 * The URL is the source of truth: typing rewrites ?q= (replace), and the request
 * uses the debounced copy, so Back and refresh restore the view. Any filter change
 * resets the page, because a later page may not exist under the new filter.
 */
export function useCollectionsPage() {
	const search = useSearch({ from: "/_web/collections/" });
	const navigate = useNavigate({ from: "/collections/" });
	const debouncedQ = useDebounce({ value: search.q ?? "", delay: 300 });
	const q = debouncedQ.trim() !== "" ? debouncedQ : undefined;
	const { data: collections, isLoading, isError, refetch } = useCollections({ ...search, q });

	const setQuery = (value: string) => {
		detach(
			navigate({
				search: (prev) => ({ ...prev, q: value.trim() !== "" ? value : undefined, page: undefined }),
				replace: true,
				resetScroll: false,
			}),
		);
	};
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
			q: search.q ?? "",
			sort: search.sort ?? "name-asc",
			minItems: search.minItems,
			hasFilters: search.q !== undefined || search.sort !== undefined || search.minItems !== undefined,
		},
		actions: { setQuery, setSort, setMinItems, setPage, clearFilters },
	};
}
