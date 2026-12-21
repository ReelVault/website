import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { searchKeys } from "../utils/query-keys";
import type { UniversalSearchRequest } from "../utils/search-request";

/** One paginated `/search` request per view, keyed by the exact query sent to the server. */
export function useUniversalSearch(request: UniversalSearchRequest) {
	const query = useQuery({
		queryKey: searchKeys.universal(request),
		queryFn: () => reelvault.search.get(request),
		enabled: request.q.length >= 2,
		placeholderData: keepPreviousData,
		staleTime: 300_000,
	});

	const results = query.data?.data ?? [];

	return {
		results,
		total: query.data?.total ?? 0,
		page: query.data?.page ?? request.page,
		totalPages: query.data?.totalPages ?? 0,
		hasMore: query.data?.hasMore ?? false,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		isError: query.isError,
		hasData: query.data !== undefined,
		hasResults: results.length > 0,
		refetch: query.refetch,
	};
}
