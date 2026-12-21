import type { Top10Window } from "@reelvault/sdk/client";
import { queryOptions, useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { metadataCardFields, metadataCardQuery } from "../utils/fields";
import { discoveryKeys } from "../utils/query-keys";

export const TOP10_LIMIT = 10;

export function isTop10Window(value: unknown): value is Top10Window {
	return value === "week" || value === "month";
}

export const top10QueryOptions = (window: Top10Window) =>
	queryOptions({
		queryKey: discoveryKeys.top10(window),
		// The cards draw poster, rating and profile state; genres stay hidden in this row.
		queryFn: () =>
			reelvault.discover.listTop10({
				window,
				limit: TOP10_LIMIT,
				fields: metadataCardFields,
				include: ["images", "rating", "state"],
				imageTypes: metadataCardQuery.imageTypes,
			}),
		staleTime: 60_000,
	});

export function useTop10(window: Top10Window) {
	return useQuery(top10QueryOptions(window));
}
