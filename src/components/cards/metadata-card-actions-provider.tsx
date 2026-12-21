import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { reelvault } from "@/client/client";
import { refreshImagesForId, refreshMetadataForId, warmMetadataRefresh } from "@/client/hooks/use-lazy-metadata-refresh";
import { usePlaybackMutations } from "@/client/hooks/use-me-playback";
import { useHideRatingOverlay } from "@/client/hooks/use-profile-preferences";
import { getTitleState } from "@/client/hooks/use-title-state";
import { useMePermissions } from "@/client/hooks/use-viewer";
import { useWatchlistToggle } from "@/client/hooks/use-watchlist";
import { mePlaybackKeys } from "@/client/utils/query-keys";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { type MetadataCardAction, MetadataCardActionsContext, type MetadataCardActionsContextValue } from "./metadata-card-actions-context";
import { copyTitleId, copyTitleLink } from "./use-metadata-card-actions";

/** The file a watch-state change applies to: the cached suggestion entry, else one lookup through it. */
async function resolveMediaFileId(queryClient: QueryClient, metadataId: string): Promise<string | undefined> {
	try {
		const result = await queryClient.query({
			queryKey: mePlaybackKeys.suggestions(metadataId),
			queryFn: () => reelvault.me.getPlaybackSuggestions(metadataId),
		});

		return result.suggestion?.mediaFileId;
	} catch {
		// No cached suggestion available — the caller shows the "no video" toast.
		return undefined;
	}
}

/**
 * The grid-level card action host: one watchlist toggle, one playback
 * mutation set, one permissions / preferences read for the whole grid,
 * instead of per card. Nested providers reuse the outer host.
 */
export function MetadataCardActionsProvider({ children }: { children: ReactNode }) {
	const parent = useContext(MetadataCardActionsContext);
	if (parent) return <>{children}</>;

	return <MetadataCardActionsProviderInner>{children}</MetadataCardActionsProviderInner>;
}

function MetadataCardActionsProviderInner({ children }: { children: ReactNode }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { hasPermission } = useMePermissions();
	const hideRatingOverlay = useHideRatingOverlay();
	const watchlistToggle = useWatchlistToggle();
	const playback = usePlaybackMutations();
	// Titles whose metadata or artwork refresh is still running: their menu
	// item stays disabled, and leaving the grid's page cancels the background waits.
	const [refreshingMetadataIds, setRefreshingMetadataIds] = useState<ReadonlySet<string>>(new Set());
	const [refreshingImageIds, setRefreshingImageIds] = useState<ReadonlySet<string>>(new Set());
	const cancelledRef = useRef(false);

	useEffect(() => {
		cancelledRef.current = false;

		return () => {
			cancelledRef.current = true;
		};
	}, []);

	const run = useCallback(
		(action: MetadataCardAction, metadataId: string): void => {
			switch (action) {
				case "toggleWatchlist": {
					const inWatchlist = getTitleState(queryClient, metadataId)?.inDefaultList ?? false;
					const nextState = !inWatchlist;
					watchlistToggle.mutate(
						{ metadataId, inWatchlist },
						{
							onSuccess: () =>
								toast.success(nextState ? m.components_metadata_card_added_to_list() : m.components_metadata_card_removed_from_list(), {
									duration: 8000,
									action: {
										label: m.common_undo(),
										onClick: () => watchlistToggle.mutate({ metadataId, inWatchlist: nextState }),
									},
								}),
						},
					);
					break;
				}
				case "markWatched":
					// Transition consumes the async lookup + mutation without a floating chain.
					startTransition(async () => {
						const mediaFileId = await resolveMediaFileId(queryClient, metadataId);
						if (mediaFileId) {
							await playback.markAsWatched({ mediaFileId, metadataId });
						} else {
							toast.error(m.components_no_video_file_to_mark());
						}
					});
					break;
				case "markUnwatched":
					startTransition(async () => {
						const mediaFileId = await resolveMediaFileId(queryClient, metadataId);
						if (mediaFileId) {
							await playback.unmarkWatched(mediaFileId, metadataId);
						} else {
							toast.error(m.components_no_video_file_to_mark());
						}
					});
					break;
				case "copyLink":
					copyTitleLink(metadataId);
					break;
				case "copyId":
					copyTitleId(metadataId);
					break;
				case "openFileDetails":
					detach(navigate({ to: "/media-files/$id", params: { id: metadataId } }));
					break;
				case "refreshMetadata": {
					setRefreshingMetadataIds((previous) => new Set(previous).add(metadataId));
					const task = refreshMetadataForId(queryClient, metadataId, { isCancelled: () => cancelledRef.current });
					detach(
						(async () => {
							try {
								await task;
							} catch {
								// The failure already reported where it happened.
							}
							if (cancelledRef.current) return;
							setRefreshingMetadataIds((previous) => {
								const next = new Set(previous);
								next.delete(metadataId);

								return next;
							});
						})(),
					);
					break;
				}
				case "refreshImages": {
					setRefreshingImageIds((previous) => new Set(previous).add(metadataId));
					const task = refreshImagesForId(queryClient, metadataId, { isCancelled: () => cancelledRef.current });
					detach(
						(async () => {
							try {
								await task;
							} catch {
								// The failure already reported where it happened.
							}
							if (cancelledRef.current) return;
							setRefreshingImageIds((previous) => {
								const next = new Set(previous);
								next.delete(metadataId);

								return next;
							});
						})(),
					);
					break;
				}
				case "warmRefresh":
					warmMetadataRefresh();
					break;
				default:
					break;
			}
		},
		[navigate, queryClient, watchlistToggle, playback],
	);

	const canEdit = hasPermission("metadata.edit");
	const canRefresh = hasPermission("metadata.refresh");
	const value: MetadataCardActionsContextValue = useMemo(
		() => ({
			run,
			canEdit,
			canRefresh,
			hideRatingOverlay,
			isWatchlistPendingFor: (metadataId: string) => watchlistToggle.isPending && watchlistToggle.variables.metadataId === metadataId,
			isMarkingWatchedFor: (metadataId: string) =>
				(playback.isMarkingWatched && playback.markingMetadataId === metadataId) ||
				(playback.isUnmarkingWatched && playback.unmarkingMetadataId === metadataId),
			isRefreshingMetadataFor: (metadataId: string) => refreshingMetadataIds.has(metadataId),
			isRefreshingImagesFor: (metadataId: string) => refreshingImageIds.has(metadataId),
		}),
		[run, canEdit, canRefresh, hideRatingOverlay, watchlistToggle, playback, refreshingMetadataIds, refreshingImageIds],
	);

	return <MetadataCardActionsContext.Provider value={value}>{children}</MetadataCardActionsContext.Provider>;
}
