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
			reelvault.metadata.list({ metadataIds: chunk.join(","), include: ["state"], fields: "id", limit: STATE_PAGE_SIZE }),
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

export const STATE_BATCH_WINDOW_MS = 25;

/** Waits one batch window so every card of a mount wave registers before the shared request snapshot. */
export function waitForStateBatchWindow(): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, STATE_BATCH_WINDOW_MS);
	});
}

// --- Wanted-id registry -------------------------------------------------------
// Cards register their title while mounted (refcounted: poster and actions of
// the same card read the same id). The single batch query fetches only the
// wanted ids and drops rows of unmounted cards, so one entry serves every card
// without refetching every title the session has seen.
const wantedTitleIds = new Map<string, number>();

/** Registers one mounted reader of a title's state; the returned cleanup unregisters it. */
export function registerTitleStateId(metadataId: string): () => void {
	wantedTitleIds.set(metadataId, (wantedTitleIds.get(metadataId) ?? 0) + 1);

	return () => {
		const count = (wantedTitleIds.get(metadataId) ?? 1) - 1;
		if (count <= 0) wantedTitleIds.delete(metadataId);
		else wantedTitleIds.set(metadataId, count);
	};
}

/** Titles with at least one mounted state reader right now. */
export function getWantedTitleStateIds(): string[] {
	return [...wantedTitleIds.keys()];
}

// --- Batched fetch scheduler --------------------------------------------------
let pendingStateIds = new Set<string>();
let stateBatchPromise: Promise<Map<string, MetadataState>> | null = null;
let stateBatchTimer: ReturnType<typeof setTimeout> | null = null;
let stateBatchResolve: ((states: Map<string, MetadataState> | Promise<Map<string, MetadataState>>) => void) | null = null;

function scheduleStateBatch(): Promise<Map<string, MetadataState>> {
	stateBatchPromise ??= new Promise<Map<string, MetadataState>>((resolve) => {
		stateBatchResolve = resolve;
		stateBatchTimer = setTimeout(() => {
			const ids = [...pendingStateIds];
			pendingStateIds = new Set();
			stateBatchPromise = null;
			stateBatchTimer = null;
			stateBatchResolve = null;
			// Resolving with the inner promise adopts its state, so rejections keep
			// propagating to every waiter exactly as before.
			resolve(fetchMetadataStates(ids));
		}, STATE_BATCH_WINDOW_MS);
	});

	return stateBatchPromise;
}

/**
 * Queue one title's state in the shared 25 ms batch — one request per mount
 * wave in total. Used to fill ids the shared batch entry does not carry yet
 * (a card mounting under a fresh entry). Rows that already carry `state` seed
 * the entry at mount instead, so no fetch is queued for them.
 */
export function scheduleMetadataStates(metadataId: string): Promise<Map<string, MetadataState>> {
	pendingStateIds.add(metadataId);

	return scheduleStateBatch();
}

/**
 * Clears the shared batch state on logout / profile switch, so one profile's pending ids never fetch for the next.
 * The pending timer is cancelled too: left alive, it would fire into the next
 * profile's batch, drain its ids, and settle that batch with an empty map.
 * The abandoned waiters settle with an empty map so none of them hangs; their
 * profile-scoped observers are being torn down by the caller anyway.
 */
export function resetMetadataStateBatch(): void {
	if (stateBatchTimer !== null) clearTimeout(stateBatchTimer);
	pendingStateIds = new Set();
	stateBatchPromise = null;
	stateBatchTimer = null;
	const resolve = stateBatchResolve;
	stateBatchResolve = null;
	resolve?.(new Map());
	wantedTitleIds.clear();
}
