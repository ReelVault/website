import { queryOptions, useQuery } from "@tanstack/react-query";
import { TOP10_LIMIT, type Top10Window, top10Api } from "../top10-api";
import { discoveryKeys } from "../utils/query-keys";

export const top10QueryOptions = (window: Top10Window) =>
	queryOptions({
		queryKey: discoveryKeys.top10(window),
		queryFn: () => top10Api.get({ window, limit: TOP10_LIMIT }),
		staleTime: 60_000,
	});

export function useTop10(window: Top10Window) {
	return useQuery(top10QueryOptions(window));
}
