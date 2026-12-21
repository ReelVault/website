import type { UpcomingQuery } from "@reelvault/sdk/client";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { discoveryKeys } from "../utils/query-keys";

export const upcomingQueryOptions = (params: UpcomingQuery) =>
	queryOptions({
		queryKey: discoveryKeys.upcoming(params),
		queryFn: () => reelvault.discover.listUpcoming(params),
		staleTime: 30_000,
		placeholderData: keepPreviousData,
	});

export function useUpcoming(params: UpcomingQuery) {
	return useQuery(upcomingQueryOptions(params));
}
