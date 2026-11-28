import type { WatchStatus } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { mePlaybackKeys } from "../utils/query-keys";

// Batched watch status, like the watchlist flags: every card that mounts within
// one 25 ms window joins ONE `GET /me/watch-statuses` request (chunked at the
// server's 500-id cap), and the result feeds each card's own query.

const BATCH_WINDOW_MS = 25;
const BATCH_MAX_IDS = 500;

type WatchStatusEntry = Omit<WatchStatus, "metadataId">;

const UNWATCHED: WatchStatusEntry = { status: "unwatched", progressPercent: null };

let pendingIds = new Set<string>();
let batchPromise: Promise<Map<string, WatchStatusEntry>> | null = null;

async function fetchWatchStatuses(ids: string[]): Promise<Map<string, WatchStatusEntry>> {
	const chunks = Array.from({ length: Math.ceil(ids.length / BATCH_MAX_IDS) }, (_, index) =>
		ids.slice(index * BATCH_MAX_IDS, (index + 1) * BATCH_MAX_IDS),
	);
	const responses = await Promise.all(chunks.map((chunk) => reelvault.me.getWatchStatuses(chunk)));

	return new Map(responses.flatMap((response) => response.statuses.map(({ metadataId, ...entry }) => [metadataId, entry] as const)));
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
