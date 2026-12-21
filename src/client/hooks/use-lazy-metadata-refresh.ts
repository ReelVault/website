import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { detach } from "@/lib/detach";

import type { OperationPollOptions, RefreshMetadataOptions } from "./metadata-entity-refresh";

// Module scope keeps the dynamic import out of the compiled hook graph while
// still deferring the admin refresh module until an action is invoked.
const loadRefreshHelpers = () => import("./metadata-entity-refresh");

/** Fetches the helper module on menu-item intent (hover/focus) so the click does not pay the import before any feedback. */
export const warmMetadataRefresh = () => detach(loadRefreshHelpers());

interface PendingRefresh {
	promise: Promise<void>;
	cancellers: Set<() => boolean>;
}

const neverCancelled = () => false;

/**
 * Runs one refresh per title: a repeat call joins the running refresh instead
 * of queueing another one. Every caller registers its own cancel check, and
 * the shared wait cancels only once all joined callers have cancelled, so a
 * caller that unmounts never discards the refresh a live sibling still awaits.
 */
function joinRefresh(
	pending: Map<string, PendingRefresh>,
	metadataId: string,
	isCancelled: (() => boolean) | undefined,
	run: (isCancelled: () => boolean) => Promise<void>,
): Promise<void> {
	const existing = pending.get(metadataId);
	if (existing) {
		existing.cancellers.add(isCancelled ?? neverCancelled);

		return existing.promise;
	}

	const entry: PendingRefresh = { promise: Promise.resolve(), cancellers: new Set() };
	entry.cancellers.add(isCancelled ?? neverCancelled);
	entry.promise = run(() => [...entry.cancellers].every((cancelled) => cancelled()));
	pending.set(metadataId, entry);
	detach(
		(async () => {
			try {
				await entry.promise;
			} catch {
				// Cleanup below still runs; callers observe the failure themselves.
			}
			if (pending.get(metadataId) === entry) pending.delete(metadataId);
		})(),
	);

	return entry.promise;
}

const pendingMetadataRefreshes = new Map<string, PendingRefresh>();
const pendingImageRefreshes = new Map<string, PendingRefresh>();

/** Refresh actions for any title, for shared (grid-level) action hosts that do not bind one title. */
export function refreshMetadataForId(queryClient: QueryClient, metadataId: string, options: RefreshMetadataOptions = {}): Promise<void> {
	return joinRefresh(pendingMetadataRefreshes, metadataId, options.isCancelled, async (isCancelled) => {
		const { refreshMetadataEntity } = await loadRefreshHelpers();
		await refreshMetadataEntity(queryClient, metadataId, { isCancelled });
	});
}

/**
 * Artwork refresh for any title; see `refreshMetadataForId`. The queued job
 * is announced as soon as the server accepts it, and the background poll
 * only revalidates the title once it completes — a failure still reports.
 * While one refresh for the title is running, further calls return the
 * running promise instead of queueing another operation.
 */
export function refreshImagesForId(queryClient: QueryClient, metadataId: string, pollOptions: OperationPollOptions = {}): Promise<void> {
	return joinRefresh(pendingImageRefreshes, metadataId, pollOptions.isCancelled, async (isCancelled) => {
		const { refreshMetadataImagesEntity } = await loadRefreshHelpers();
		await refreshMetadataImagesEntity(queryClient, metadataId, {
			...pollOptions,
			isCancelled,
			announceQueued: true,
			announceCompletion: false,
		});
	});
}

/**
 * User-facing refresh actions for one title. The implementation (and its admin
 * hook graph) is only fetched when someone actually invokes an action, so
 * title grids and details pages don't load it on mount. Leaving the page
 * cancels the waits; each pending flag stays true while the queued job runs
 * (repeat clicks join it instead of queueing duplicates).
 */
export function useLazyMetadataRefresh(metadataId: string) {
	const queryClient = useQueryClient();
	const cancelledRef = useRef(false);
	const [isRefreshingMetadata, setIsRefreshingMetadata] = useState(false);
	const [isRefreshingImages, setIsRefreshingImages] = useState(false);

	useEffect(() => {
		cancelledRef.current = false;

		return () => {
			cancelledRef.current = true;
		};
	}, []);

	const refreshMetadata = () => {
		setIsRefreshingMetadata(true);
		const task = refreshMetadataForId(queryClient, metadataId, { isCancelled: () => cancelledRef.current });
		detach(
			(async () => {
				try {
					await task;
				} catch {
					// The failure already reported where it happened.
				}
				if (!cancelledRef.current) setIsRefreshingMetadata(false);
			})(),
		);
	};

	const refreshImages = () => {
		setIsRefreshingImages(true);
		const task = refreshImagesForId(queryClient, metadataId, { isCancelled: () => cancelledRef.current });
		detach(
			(async () => {
				try {
					await task;
				} catch {
					// The failure already reported where it happened.
				}
				if (!cancelledRef.current) setIsRefreshingImages(false);
			})(),
		);
	};

	return { refreshMetadata, refreshImages, warmRefresh: warmMetadataRefresh, isRefreshingMetadata, isRefreshingImages };
}
