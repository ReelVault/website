import type { MetadataState } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { detach } from "@/lib/detach";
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

const STATE_BATCH_WINDOW_MS = 25;
/** Both card hooks use this staleTime; seeding skips ids whose seeded entry is still fresh. */
const STATE_SEED_FRESH_MS = 30_000;

let pendingStateIds = new Set<string>();
let stateBatchPromise: Promise<Map<string, MetadataState>> | null = null;

function scheduleStateBatch(): Promise<Map<string, MetadataState>> {
	stateBatchPromise ??= new Promise((resolve) => {
		setTimeout(() => {
			const ids = [...pendingStateIds];
			pendingStateIds = new Set();
			stateBatchPromise = null;
			// Resolving with the inner promise adopts its state, so rejections keep
			// propagating to every waiter exactly as before.
			resolve(fetchMetadataStates(ids));
		}, STATE_BATCH_WINDOW_MS);
	});

	return stateBatchPromise;
}

/**
 * Queue one title's state in the shared 25 ms batch that both card hooks (watch status,
 * watchlist flag) and the list seeders below join — one request per mount wave in total,
 * instead of one duplicate request per hook.
 */
export function scheduleMetadataStates(metadataId: string): Promise<Map<string, MetadataState>> {
	pendingStateIds.add(metadataId);

	return scheduleStateBatch();
}

/** Clears the shared batch state on logout / profile switch, so one profile's pending ids never fetch for the next. */
export function resetMetadataStateBatch(): void {
	pendingStateIds = new Set();
	stateBatchPromise = null;
}

function hasFreshState(client: QueryClient, metadataId: string): boolean {
	const queryState = client.getQueryState(mePlaybackKeys.watchStatus(metadataId));

	return queryState?.data !== undefined && Date.now() - queryState.dataUpdatedAt < STATE_SEED_FRESH_MS;
}

/**
 * Seed card state for a list whose response carries no `state` (discover shelves and hero,
 * Top 10, similar titles — none of those contracts accept `include=state` yet): queue the
 * ids in the shared batch so concurrent shelves and the card hooks themselves coalesce into
 * one request, then write the per-card caches the hooks read. Detached on purpose — the list
 * paints without waiting for the batch; a failed batch reaches the card hooks through their
 * own queries, which await the same promise.
 */
export function seedMetadataStatesForIds(client: QueryClient, ids: readonly string[]): void {
	const staleIds = [...new Set(ids)].filter((id) => !hasFreshState(client, id));
	if (staleIds.length === 0) return;

	for (const id of staleIds) pendingStateIds.add(id);
	const batch = scheduleStateBatch();

	detach(async () => {
		const states = await batch;

		seedMetadataStates(
			client,
			[...states].map(([id, state]) => ({ id, state })),
		);
	});
}
