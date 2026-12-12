import type { MetadataState } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";
import { mePlaybackKeys } from "../utils/query-keys";
import { fetchMetadataStates } from "./metadata-state";

// Batched watch status, like the watchlist flags: every card that mounts within
// one 25 ms window joins ONE `GET /metadata?include=state` request (chunked at the
// page size), and the result feeds each card's own query.

const BATCH_WINDOW_MS = 25;

type WatchStatusEntry = Pick<MetadataState, "status" | "progressPercent">;

const UNWATCHED: WatchStatusEntry = { status: "unwatched", progressPercent: null };

let pendingIds = new Set<string>();
let batchPromise: Promise<Map<string, WatchStatusEntry>> | null = null;

async function fetchWatchStatuses(ids: string[]): Promise<Map<string, WatchStatusEntry>> {
	const states = await fetchMetadataStates(ids);

	return new Map([...states].map(([metadataId, { status, progressPercent }]) => [metadataId, { status, progressPercent }]));
}

function scheduleBatch(): Promise<Map<string, WatchStatusEntry>> {
	if (batchPromise) return batchPromise;

	batchPromise = new Promise((resolve) => {
		setTimeout(() => {
			const ids = [...pendingIds];
			pendingIds = new Set();
			batchPromise = null;
			resolve(fetchWatchStatuses(ids));
		}, BATCH_WINDOW_MS);
	});

	return batchPromise;
}

/** Watched / in-progress / unwatched state of one title for the active profile. */
export function useWatchStatus(metadataId: string) {
	const query = useQuery({
		queryKey: mePlaybackKeys.watchStatus(metadataId),
		queryFn: async () => {
			pendingIds.add(metadataId);
			const statuses = await scheduleBatch();

			return statuses.get(metadataId) ?? UNWATCHED;
		},
		enabled: Boolean(metadataId),
		staleTime: 30_000,
	});

	return query.data ?? UNWATCHED;
}
