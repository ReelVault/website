import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { discoverApi, type UpcomingParams } from "../discover-api";
import { discoveryKeys } from "../utils/query-keys";

export const upcomingQueryOptions = (params: UpcomingParams) =>
	queryOptions({
		queryKey: discoveryKeys.upcoming(params),
		queryFn: () => discoverApi.upcoming(params),
		staleTime: 30_000,
		placeholderData: keepPreviousData,
	});

export function useUpcoming(params: UpcomingParams) {
	return useQuery(upcomingQueryOptions(params));
}
