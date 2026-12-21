import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { pollWhile } from "../utils/poll-while";
import { adminKeys } from "../utils/query-keys";

export function useAdminResources(hours = 24) {
	return useQuery({
		queryKey: adminKeys.resources(hours),
		queryFn: () => reelvault.admin.settings.getResources({ hours }),
		placeholderData: keepPreviousData,
		// An idle server with monitoring off (or no samples yet) cannot produce new
		// data, so stop polling instead of hitting the endpoint forever.
		// Not realtime-gated: resource alerts fire only on threshold crossings,
		// so they cannot keep the current samples/aggregates fresh between alerts.
		refetchInterval: pollWhile({
			isActive: (data) => data?.config.monitoringEnabled === true && data.current != null,
			activeMs: 15_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
		refetchIntervalInBackground: false,
		staleTime: 10_000,
	});
}
