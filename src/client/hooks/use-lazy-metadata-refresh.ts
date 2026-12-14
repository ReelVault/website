import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { detach } from "@/lib/detach";
import type { OperationPollOptions } from "./metadata-entity-refresh";

// Module scope keeps the dynamic import out of the compiled hook graph while
// still deferring the admin refresh module until an action is invoked.
const loadRefreshHelpers = () => import("./metadata-entity-refresh");

/** Fetches the helper module on menu-item intent (hover/focus) so the click does not pay the import before any feedback. */
export const warmMetadataRefresh = () => detach(loadRefreshHelpers());

/** Refresh actions for any title, for shared (grid-level) action hosts that do not bind one title. */
export function refreshMetadataForId(queryClient: QueryClient, metadataId: string): void {
	detach(async () => {
		const { refreshMetadataEntity } = await loadRefreshHelpers();
		await refreshMetadataEntity(queryClient, metadataId);
	});
}

/** Artwork refreshes already queued per title; a repeat click joins the running one instead of queueing a duplicate. */
const pendingImageRefreshes = new Map<string, Promise<void>>();

/**
 * Artwork refresh for any title; see `refreshMetadataForId`. The queued job
 * is announced as soon as the server accepts it, and the background poll
 * only revalidates the title once it completes — a failure still reports.
 * While one refresh for the title is running, further calls return the
 * running promise instead of queueing another operation.
 */
export function refreshImagesForId(queryClient: QueryClient, metadataId: string, pollOptions: OperationPollOptions = {}): Promise<void> {
	const pending = pendingImageRefreshes.get(metadataId);
	if (pending) return pending;

	const task = (async () => {
		const { refreshMetadataImagesEntity } = await loadRefreshHelpers();
		await refreshMetadataImagesEntity(queryClient, metadataId, {
			...pollOptions,
			announceQueued: true,
			announceCompletion: false,
		});
	})();
	pendingImageRefreshes.set(metadataId, task);
	detach(
		(async () => {
			try {
				await task;
			} catch {
				// Cleanup below still runs; callers observe the failure themselves.
			}
			if (pendingImageRefreshes.get(metadataId) === task) pendingImageRefreshes.delete(metadataId);
		})(),
	);

	return task;
}

/**
 * User-facing refresh actions for one title. The implementation (and its admin
 * hook graph) is only fetched when someone actually invokes an action, so
 * title grids and details pages don't load it on mount. Leaving the page
 * cancels the artwork wait; `isRefreshingImages` stays true while the
 * queued job runs (repeat clicks join it instead of queueing duplicates).
 */
export function useLazyMetadataRefresh(metadataId: string) {
	const queryClient = useQueryClient();
	const cancelledRef = useRef(false);
	const [isRefreshingImages, setIsRefreshingImages] = useState(false);

	useEffect(() => {
		cancelledRef.current = false;

		return () => {
			cancelledRef.current = true;
		};
	}, []);

	const refreshMetadata = () => refreshMetadataForId(queryClient, metadataId);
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

	return { refreshMetadata, refreshImages, warmRefresh: warmMetadataRefresh, isRefreshingImages };
}
