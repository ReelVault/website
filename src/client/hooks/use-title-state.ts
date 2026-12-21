import type { MetadataState } from "@reelvault/sdk";
import { hashKey, type QueryClient, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { detach, noopCleanup } from "@/lib/detach";

import { mePlaybackKeys } from "../utils/query-keys";
import {
	fetchMetadataStates,
	getWantedTitleStateIds,
	registerTitleStateId,
	scheduleMetadataStates,
	waitForStateBatchWindow,
} from "./metadata-state";

/** Every mounted card's profile state in one normalized map — the single shared cache entry. */
export type TitleStateMap = Readonly<Record<string, MetadataState>>;

/** No server state row for the title: unwatched and off the default list. */
export const UNWATCHED_TITLE_STATE: MetadataState = { inDefaultList: false, status: "unwatched", progressPercent: null };

const titleStatesKey = mePlaybackKeys.titleStates();
const titleStatesHash = hashKey(titleStatesKey);

/**
 * Fetches the wanted titles (mounted readers) in one batched request and keeps
 * only their rows in the map. The batch window lets a mounting wave register
 * first, so the snapshot covers the whole wave and costs one request total;
 * rows for unmounted cards are dropped so a later invalidation never refetches
 * every title the session has seen. A card mounting again under the fresh
 * entry joins the missing-row scheduler for its own single row.
 */
async function fetchTitleStateBatch(client: QueryClient): Promise<TitleStateMap> {
	await waitForStateBatchWindow();

	const previous = client.getQueryData<TitleStateMap>(titleStatesKey) ?? {};
	const wanted = getWantedTitleStateIds();
	if (wanted.length === 0) return previous;

	const states = await fetchMetadataStates(wanted);
	const next: Record<string, MetadataState> = {};
	for (const id of wanted) {
		next[id] = states.get(id) ?? previous[id] ?? UNWATCHED_TITLE_STATE;
	}

	return next;
}

export const titleStateQueryOptions = () =>
	queryOptions({
		queryKey: titleStatesKey,
		queryFn: ({ client }) => fetchTitleStateBatch(client),
		staleTime: 30_000,
	});

/** The shared entry's row for one title, or undefined when the batch has not carried it yet. */
export function getTitleState(client: QueryClient, metadataId: string): MetadataState | undefined {
	return client.getQueryData<TitleStateMap>(titleStatesKey)?.[metadataId];
}

/** Writes one title's row into the shared map (seed / optimistic flip / rollback); returns the previous row. */
export function patchTitleState(client: QueryClient, metadataId: string, patch: Partial<MetadataState>): MetadataState | undefined {
	const previous = getTitleState(client, metadataId);
	if (!previous) return undefined;

	client.setQueryData<TitleStateMap>(titleStatesKey, (current) =>
		current?.[metadataId] ? { ...current, [metadataId]: { ...current[metadataId], ...patch } } : current,
	);

	return previous;
}

/** Restores a row captured by `patchTitleState` (mutation rollback). */
export function restoreTitleState(client: QueryClient, metadataId: string, previous: MetadataState): void {
	client.setQueryData<TitleStateMap>(titleStatesKey, (current) => (current ? { ...current, [metadataId]: previous } : current));
}

/** Merges fetched rows into the shared map, filling requested ids the server sent no row for. */
function mergeTitleStates(client: QueryClient, states: ReadonlyMap<string, MetadataState>, requestedIds: readonly string[]): void {
	client.setQueryData<TitleStateMap>(titleStatesKey, (current) => {
		const next: Record<string, MetadataState> = { ...current };
		for (const id of requestedIds) {
			next[id] = states.get(id) ?? current?.[id] ?? UNWATCHED_TITLE_STATE;
		}
		for (const [id, state] of states) {
			next[id] = state;
		}

		return next;
	});
}

/** The batch query scoped to one title: every card subscribes the same single entry and selects its row. */
export function useTitleStateQuery(metadataId: string, seed?: MetadataState) {
	useEffect(() => {
		if (!metadataId) return noopCleanup;

		return registerTitleStateId(metadataId);
	}, [metadataId]);

	const query = useQuery({
		...titleStateQueryOptions(),
		enabled: Boolean(metadataId),
		initialData: seed && metadataId ? { [metadataId]: seed } : undefined,
		select: (data: TitleStateMap) => data[metadataId],
	});

	return query;
}

/**
 * Profile state of one title from the shared batch entry.
 *
 * `state` seeds the row a card already carries (`include=state`): it is read
 * until the batch carries the id, and seeded into the entry so toggles and
 * later cards see it — never by a fetch of its own. Invalidations of
 * `progressAll` (mark-watched, realtime, toggles) refetch the one entry and
 * every card updates from it.
 */
export function useTitleState(metadataId: string, state?: MetadataState): MetadataState | undefined {
	const queryClient = useQueryClient();
	const entry = useTitleStateQuery(metadataId, state).data;

	// Seed the shared entry from the row-carried state when the batch does not carry this id yet.
	useEffect(() => {
		if (!(metadataId && state) || entry) return;

		clientSeedTitleState(queryClient, metadataId, state);
	}, [metadataId, state, entry, queryClient]);

	// A card mounting under an already-fresh entry whose map lacks its id joins
	// the shared fetch scheduler (one request per wave) and merges the reply in.
	// The cache subscription re-checks after an in-flight refetch lands, in case
	// this id registered after that refetch's snapshot.
	useEffect(() => {
		if (!metadataId || entry || state) return noopCleanup;

		let cancelled = false;
		const ensure = () => {
			if (cancelled || getTitleState(queryClient, metadataId)) return;

			const cache = queryClient.getQueryState(titleStatesKey);
			if (cache?.status !== "success" || cache.fetchStatus !== "idle") return;

			detach(async () => {
				const states = await scheduleMetadataStates(metadataId);
				if (!cancelled) mergeTitleStates(queryClient, states, [metadataId]);
			});
		};

		ensure();
		const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
			if (event.query.queryHash === titleStatesHash) ensure();
		});

		return () => {
			cancelled = true;
			unsubscribe();
		};
	}, [metadataId, entry, state, queryClient]);

	return entry ?? state;
}

function clientSeedTitleState(client: QueryClient, metadataId: string, state: MetadataState): void {
	client.setQueryData<TitleStateMap>(titleStatesKey, (current) => (current?.[metadataId] ? current : { ...current, [metadataId]: state }));
}
