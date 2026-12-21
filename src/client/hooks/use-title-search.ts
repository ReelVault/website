import type { SearchResult } from "@reelvault/sdk";
import { defineFields } from "@reelvault/sdk/common/fields";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useDebounce } from "../../hooks/use-debounce";
import { reelvault } from "../client";
import { searchKeys } from "../utils/query-keys";
import { buildSearchRequest } from "../utils/search-request";

interface TitleSearchOptions {
	/** Controlled query text — when omitted the hook owns its input state. */
	query?: string;
	debounceDelay?: number;
	limit?: number;
}

/** Movies and series matching the typed text, from `GET /search` restricted to title kinds. */
export function useTitleSearch(options?: TitleSearchOptions) {
	const [internalQuery, setInternalQuery] = useState("");
	const query = options?.query ?? internalQuery;
	const debouncedQuery = useDebounce({ value: query, delay: options?.debounceDelay ?? 500 });
	const limit = options?.limit ?? 20;
	const request = {
		...buildSearchRequest(debouncedQuery, "movie,tv_show", 1),
		limit,
		fields: defineFields<SearchResult>()("type", "id", "title"),
	};
	const searchQuery = useQuery({
		queryKey: searchKeys.universal(request),
		placeholderData: keepPreviousData,
		queryFn: () => reelvault.search.get(request),
		enabled: debouncedQuery.length >= 2,
		staleTime: 300_000,
	});
	const titles = searchQuery.data?.data ?? [];

	return {
		query,
		setQuery: setInternalQuery,
		titles,
		isLoading: searchQuery.isLoading,
		isFetching: searchQuery.isFetching,
		isError: searchQuery.isError,
		hasResults: titles.length > 0,
		refetch: searchQuery.refetch,
	};
}
