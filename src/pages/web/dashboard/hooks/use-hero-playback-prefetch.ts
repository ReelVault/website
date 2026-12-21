import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { reelvault } from "@/client/client";
import { mePlaybackKeys } from "@/client/utils/query-keys";
import { detach } from "@/lib/detach";
import { whenIdle } from "@/lib/idle";

// Matches the staleTime of usePlaybackSuggestion, so a prefetched entry is
// read as fresh by the Play button instead of triggering a second request.
const SUGGESTION_STALE_MS = 5 * 60 * 1000;

/**
 * Warms smart-play suggestions for the slides about to be seen (the caller
 * passes the current slide and the next one; rotation is deterministic).
 *
 * Prefetches start on idle, so a slide change before idle cancels the pending
 * wave entirely. A slide change after a fetch started cancels that fetch —
 * unless another observer (e.g. a card for the same title) is using the same
 * query — while slides staying in the window keep their in-flight fetch.
 * Fresh cache entries are never re-requested (`queryClient.query` honours
 * the stale time, and in-flight fetches are deduped by TanStack Query).
 */
export function useHeroPlaybackPrefetch(metadataIds: readonly string[]) {
	const queryClient = useQueryClient();
	const idsKey = [...new Set(metadataIds.filter((id) => id.trim().length > 0))].join(",");
	const previousIdsRef = useRef<string[]>([]);

	useEffect(() => {
		const desiredIds = idsKey ? idsKey.split(",") : [];

		const desiredSet = new Set(desiredIds);
		for (const droppedId of previousIdsRef.current) {
			if (desiredSet.has(droppedId)) continue;
			const queryKey = mePlaybackKeys.suggestions(droppedId);
			const query = queryClient.getQueryCache().find({ queryKey, exact: true });
			if (query?.getObserversCount() === 0) {
				detach(queryClient.cancelQueries({ queryKey, exact: true }));
			}
		}
		previousIdsRef.current = desiredIds;

		return whenIdle(() => {
			if (desiredIds.length === 0) return;

			detach(
				Promise.allSettled(
					desiredIds.map((metadataId) =>
						queryClient.query({
							queryKey: mePlaybackKeys.suggestions(metadataId),
							queryFn: ({ signal }) => reelvault.me.getPlaybackSuggestions(metadataId, { signal }),
							staleTime: SUGGESTION_STALE_MS,
						}),
					),
				),
			);
		});
	}, [queryClient, idsKey]);
}
