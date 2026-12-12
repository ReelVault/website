import type { MetadataState } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";
import { mePlaybackKeys } from "../utils/query-keys";
import { scheduleMetadataStates } from "./metadata-state";

// Batched watch status: every card that mounts within one 25 ms window joins the
// shared state batch (see metadata-state.ts) — the same single
// `GET /metadata?include=state` request also feeds the watchlist flags.

type WatchStatusEntry = Pick<MetadataState, "status" | "progressPercent">;

const UNWATCHED: WatchStatusEntry = { status: "unwatched", progressPercent: null };

/** Watched / in-progress / unwatched state of one title for the active profile. */
export function useWatchStatus(metadataId: string) {
	const query = useQuery({
		queryKey: mePlaybackKeys.watchStatus(metadataId),
		queryFn: async () => {
			const states = await scheduleMetadataStates(metadataId);
			const state = states.get(metadataId);

			return state ? { status: state.status, progressPercent: state.progressPercent } : UNWATCHED;
		},
		enabled: Boolean(metadataId),
		staleTime: 30_000,
	});

	return query.data ?? UNWATCHED;
}
