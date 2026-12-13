import type { Top10Window } from "@reelvault/sdk/client";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { metadataCardFields } from "../utils/fields";
import { discoveryKeys } from "../utils/query-keys";

export const TOP10_LIMIT = 10;

export function isTop10Window(value: unknown): value is Top10Window {
	return value === "week" || value === "month";
}

export const top10QueryOptions = (window: Top10Window) =>
	queryOptions({
		queryKey: discoveryKeys.top10(window),
		// Top 10 rows carry no `state` yet; mounted cards join the shared state batch themselves.
		queryFn: () => reelvault.discover.getTop10({ window, limit: TOP10_LIMIT, fields: metadataCardFields }),
		staleTime: 60_000,
	});

export function useTop10(window: Top10Window) {
	return useQuery(top10QueryOptions(window));
}
