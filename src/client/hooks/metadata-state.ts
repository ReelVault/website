import type { MetadataState } from "@reelvault/sdk";
import { reelvault } from "../client";

const STATE_PAGE_SIZE = 500;

/** The active profile's state of each title, read with `GET /metadata?metadataIds=…&include=state`, chunked at the page size. */
export async function fetchMetadataStates(ids: string[]): Promise<Map<string, MetadataState>> {
	const chunks = Array.from({ length: Math.ceil(ids.length / STATE_PAGE_SIZE) }, (_, index) =>
		ids.slice(index * STATE_PAGE_SIZE, (index + 1) * STATE_PAGE_SIZE),
	);
	const pages = await Promise.all(
		chunks.map((chunk) =>
			reelvault.metadata.getAll({ metadataIds: chunk.join(","), include: ["state"], fields: "id", limit: STATE_PAGE_SIZE }),
		),
	);
	// `state` is an include fragment, not a projected field, so the page's row type
	// does not carry it even when the request asked for it.
	const rows: Array<{ id: string; state?: MetadataState }> = pages.flatMap((page) => page.data);
	const states = new Map<string, MetadataState>();
	for (const row of rows) {
		if (row.state !== undefined) states.set(row.id, row.state);
	}

	return states;
}

const STATE_BATCH_WINDOW_MS = 25;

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
 * watchlist flag) join — one request per mount wave in total, instead of one
 * duplicate request per hook. Rows that already carry `state` seed the hooks'
 * first mount via `initialData` instead, so no entry is created for rows
 * whose cards never mount.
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
