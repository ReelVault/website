import type { MetadataState } from "@reelvault/sdk";

import { UNWATCHED_TITLE_STATE, useTitleState } from "./use-title-state";

type WatchStatusEntry = Pick<MetadataState, "status" | "progressPercent">;

/**
 * Watched / in-progress / unwatched state of one title for the active profile,
 * read from the shared title-state batch entry (see use-title-state.ts).
 * `state` seeds the first mount from the row the card already carries
 * (`include=state`); invalidations still refetch through the one batch entry.
 */
export function useWatchStatus(metadataId: string, state?: MetadataState): WatchStatusEntry {
	const entry = useTitleState(metadataId, state);

	return entry ? { status: entry.status, progressPercent: entry.progressPercent } : UNWATCHED_TITLE_STATE;
}
