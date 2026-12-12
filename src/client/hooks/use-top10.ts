import type { Top10Window } from "@reelvault/sdk/client";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { discoveryKeys } from "../utils/query-keys";
import { seedMetadataStatesForIds } from "./metadata-state";

export const TOP10_LIMIT = 10;

export function isTop10Window(value: unknown): value is Top10Window {
	return value === "week" || value === "month";
}

export const top10QueryOptions = (window: Top10Window) =>
	queryOptions({
		queryKey: discoveryKeys.top10(window),
		// Top 10 rows carry no `state` yet, so queue their ids in the shared state batch
		// and seed the per-card caches (see metadata-state.ts).
		queryFn: async ({ client }) => {
			const response = await reelvault.discover.getTop10({ window, limit: TOP10_LIMIT });

			seedMetadataStatesForIds(
				client,
				response.items.map((item) => item.metadata.id),
			);

			return response;
		},
		staleTime: 60_000,
	});

export function useTop10(window: Top10Window) {
	return useQuery(top10QueryOptions(window));
}
