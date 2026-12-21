import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { pollWhile } from "../utils/poll-while";
import { adminKeys } from "../utils/query-keys";

export function useAdminCacheStats() {
	return useQuery({
		queryKey: adminKeys.cacheStats(),
		queryFn: () => reelvault.admin.settings.getCacheStats(),
		// Cache sizes only change when something uses the caches; an entirely
		// empty set of disk/memory caches is idle and needs no 30 s poll.
		// Not realtime-gated: worker events invalidate this cache, but memory
		// caches fill on ordinary requests and disk transcodes/images grow
		// during playback/requests with no covering event, so the poll stays.
		refetchInterval: pollWhile({
			isActive: (data) =>
				data !== undefined && (data.memory.some((cache) => cache.entries > 0) || Object.values(data.disk).some((dir) => dir.files > 0)),
			activeMs: 30_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
		refetchIntervalInBackground: false,
		staleTime: 20_000,
	});
}

/** Deletes the optimized image copies; the cache stats are measured again once the purge finishes. */
export function usePurgeImageCache() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => reelvault.admin.settings.purgeImageCache({ dryRun: false }),
		onSuccess: async ({ files }) => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.cacheStats() });
			toast.success(m.admin_resources_image_cache_cleared({ count: files }));
		},
		onError: (error) => {
			toastError(m.admin_resources_image_cache_clear_failed(), error);
		},
	});
}
