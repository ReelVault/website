import { useNavigate, useSearch } from "@tanstack/react-router";

import { useUniversalSearch } from "@/client/hooks/use-universal-search";
import { buildSearchRequest } from "@/client/utils/search-request";
import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { detach } from "@/lib/detach";

/**
 * The URL owns `q`: typing navigates (replace) at once and only the debounced
 * URL value feeds the server request. Changing either the query or the type
 * drops `page`, because the old page may no longer exist.
 */
export function useSearchPage() {
	const search = useSearch({ from: "/_web/search" });
	const navigate = useNavigate({ from: "/search" });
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

	const page = search.page ?? 1;
	const request = buildSearchRequest(debouncedQ, search.types, page);
	const result = useUniversalSearch(request);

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
