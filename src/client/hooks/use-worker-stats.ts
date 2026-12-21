import { useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { pollWhile } from "../utils/poll-while";
import { adminKeys } from "../utils/query-keys";
import { useRealtimeConnected } from "./use-realtime";

/**
 * Single subscription to GET /admin/workers — the response feeds both the
 * scheduled-task list and the queue/pool stats, so every consumer shares this
 * query (one poller, one cache entry) instead of each hook polling on its own.
 */
export function useWorkerStats(autoRefresh = true) {
	const connected = useRealtimeConnected();

	return useQuery({
		queryKey: adminKeys.workers(),
		queryFn: () => reelvault.admin.workers.list(),
		staleTime: 15_000,
		// Worker events invalidate this cache while connected; the poll is
		// only the offline fallback.
		refetchInterval: pollWhile({
			enabled: autoRefresh && !connected,
			isActive: (data) => data?.some((w) => w.stats.active > 0 || w.stats.waiting > 0) ?? false,
			activeMs: 5_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});
}
