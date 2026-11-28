import { useNavigate, useSearch } from "@tanstack/react-router";
import { useUniversalSearch } from "@/client/hooks/use-universal-search";
import { buildSearchRequest } from "@/client/utils/search-request";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";

/**
 * The URL owns the query, result types and page. Typing rewrites `q` (replace)
 * and the server request follows the 500 ms debounced copy; changing either the
 * query or the type drops `page`, because the old page may no longer exist.
 */
export function useSearchPage() {
	const search = useSearch({ from: "/_web/search" });
	const navigate = useNavigate({ from: "/search" });
	const debouncedQ = useDebounce({ value: search.q ?? "", delay: 500 });
	const page = search.page ?? 1;
	const request = buildSearchRequest(debouncedQ, search.types, page);
	const result = useUniversalSearch(request);

	const setQuery = (value: string) => {
		detach(
			navigate({
				search: (prev) => ({ ...prev, q: value.trim() !== "" ? value : undefined, page: undefined }),
				replace: true,
				resetScroll: false,
			}),
		);
	};

	const setTypes = (types: string | undefined) => {
		detach(navigate({ search: (prev) => ({ ...prev, types, page: undefined }), replace: true, resetScroll: false }));
	};

	const setPage = (nextPage: number) => {
		detach(navigate({ search: (prev) => ({ ...prev, page: nextPage > 1 ? nextPage : undefined }), resetScroll: false }));
	};

	return {
		query: search.q ?? "",
		types: search.types,
		...result,
		actions: { setQuery, setTypes, setPage },
	};
}
