import type { MetadataState } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { reelvault } from "../client";
import { mePlaybackKeys, watchlistKeys } from "../utils/query-keys";

const STATE_PAGE_SIZE = 500;

/** The active profile's state of each title, read with `GET /metadata?metadataIds=…&include=state`, chunked at the page size. */
export async function fetchMetadataStates(ids: string[]): Promise<Map<string, MetadataState>> {
	const chunks = Array.from({ length: Math.ceil(ids.length / STATE_PAGE_SIZE) }, (_, index) =>
		ids.slice(index * STATE_PAGE_SIZE, (index + 1) * STATE_PAGE_SIZE),
	);
	const pages = await Promise.all(
		chunks.map((chunk) =>
			reelvault.metadata.getAll({ metadataIds: chunk.join(","), include: "state", fields: "id", limit: STATE_PAGE_SIZE }),
		),
	);
	const states = new Map<string, MetadataState>();
	for (const page of pages) {
		for (const row of page.data) {
			if (row.state !== undefined) states.set(row.id, row.state);
		}
	}

	return states;
}

/**
 * Seed the per-card watch-status/watchlist caches from rows that already
 * carry `include=state`, so card hooks read the grid response instead of
 * firing the batched second request. Keys are the factories the hooks use;
 * invalidation through `progressAll()` (the watch-status prefix) and the
 * watchlist status key keeps later toggles/mutations authoritative.
 */
export function seedMetadataStates(client: QueryClient, rows: ReadonlyArray<{ id: string; state?: MetadataState | undefined }>): void {
	for (const row of rows) {
		if (row.state === undefined) continue;

		const { state } = row;
		client.setQueryData(mePlaybackKeys.watchStatus(row.id), { status: state.status, progressPercent: state.progressPercent });
		client.setQueryData(watchlistKeys.status(row.id), { inWatchlist: state.inWatchlist });
	}
}
