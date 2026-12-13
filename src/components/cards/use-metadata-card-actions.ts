import type { MetadataState } from "@reelvault/sdk";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { startTransition, useState } from "react";
import { reelvault } from "@/client/client";
import { useLazyMetadataRefresh } from "@/client/hooks/use-lazy-metadata-refresh";
import { usePlaybackMutations, usePlaybackSuggestion } from "@/client/hooks/use-me-playback";
import { useMePermissions } from "@/client/hooks/use-viewer";
import { useWatchStatus } from "@/client/hooks/use-watch-status";
import { useIsOnWatchlist, useWatchlistToggle } from "@/client/hooks/use-watchlist";
import { mePlaybackKeys } from "@/client/utils/query-keys";
import { preloadIdentifyDialog } from "@/components/lazy-dialog-preloads";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { copyEntityLink, copyToClipboard } from "@/utils/clipboard-utils";
import { toast } from "@/utils/toast-facade";

interface MetadataCardTarget {
	id: string;
	title: string;
	/** Row-carried profile state (`include=state` feeds), used to seed the first mount. */
	state?: MetadataState | undefined;
}

/** Copies the public details link of a title. */
export function copyTitleLink(metadataId: string): void {
	detach(copyEntityLink(`/details/${metadataId}`, m.components_collection_card_title_link()));
}

/** Copies the id of a title. */
export function copyTitleId(metadataId: string): void {
	detach(copyToClipboard(metadataId, m.components_copy_metadata_id()));
}

/** Intent warmer for the Identify menu item: fetch its chunk on hover/focus. */
const warmIdentifyDialog = () => detach(preloadIdentifyDialog());

export function useMetadataCardActions(metadata: MetadataCardTarget) {
	const navigate = useNavigate();
	const [identifyOpen, setIdentifyOpen] = useState(false);
	const [isInteracted, setIsInteracted] = useState(false);

	// Cards have no per-item action block; the viewer is the only source of permissions.
	const { hasPermission } = useMePermissions();
	const canEdit = hasPermission("metadata.edit");
	const canRefresh = hasPermission("metadata.refresh");

	const { data: streamData, isLoading: isSuggestionLoading } = usePlaybackSuggestion(metadata.id, {
		enabled: isInteracted,
	});
	const suggestion = streamData?.suggestion;
	const { isOnWatchlist } = useIsOnWatchlist(metadata.id, metadata.state);
	const watchlistToggle = useWatchlistToggle();

	const queryClient = useQueryClient();
	const { markAsWatched, unmarkWatched, isMarkingWatched, isUnmarkingWatched } = usePlaybackMutations(metadata.id);
	const isWatched = useWatchStatus(metadata.id, metadata.state).status === "watched";
	const {
		refreshMetadata: refreshMetadataAction,
		refreshImages: refreshImagesAction,
		warmRefresh: warmRefreshAction,
	} = useLazyMetadataRefresh(metadata.id);

	/** The file a watch-state change applies to: the cached suggestion, else one lookup. */
	const resolveMediaFileId = async (): Promise<string | undefined> => {
		if (suggestion?.mediaFileId) return suggestion.mediaFileId;

		try {
			const result = await queryClient.query({
				queryKey: mePlaybackKeys.suggestions(metadata.id),
				queryFn: () => reelvault.me.getPlaybackSuggestions(metadata.id),
			});

			return result.suggestion?.mediaFileId;
		} catch {
			// No cached suggestion available — the caller shows the "no video" toast.
			return undefined;
		}
	};

	const handleMarkWatched = (): void => {
		// Transition consumes the async lookup + mutation without a floating chain.
		startTransition(async () => {
			const mediaFileId = await resolveMediaFileId();

			if (mediaFileId) {
				await markAsWatched({ mediaFileId });
			} else {
				toast.error(m.components_no_video_file_to_mark());
			}
		});
	};

	const handleMarkUnwatched = (): void => {
		startTransition(async () => {
			const mediaFileId = await resolveMediaFileId();

			if (mediaFileId) {
				await unmarkWatched(mediaFileId);
			} else {
				toast.error(m.components_no_video_file_to_mark());
			}
		});
	};

	const handleAddToWatchlist = (): void => {
		const nextState = !isOnWatchlist;
		watchlistToggle.mutate(
			{ metadataId: metadata.id, inWatchlist: isOnWatchlist },
			{
				onSuccess: () =>
					toast.success(nextState ? m.components_metadata_card_added_to_list() : m.components_metadata_card_removed_from_list(), {
						duration: 8000,
						action: { label: m.common_undo(), onClick: () => watchlistToggle.mutate({ metadataId: metadata.id, inWatchlist: nextState }) },
					}),
			},
		);
	};

	const handleCopyLink = () => copyTitleLink(metadata.id);
	const handleCopyId = () => copyTitleId(metadata.id);

	const handleInteract = () => {
		if (!isInteracted) setIsInteracted(true);
	};

	// The file list is a full page now, so the card navigates instead of opening a dialog.
	const handleOpenFileDetails = () => detach(navigate({ to: "/media-files/$id", params: { id: metadata.id } }));
	const handleOpenIdentify = () => setIdentifyOpen(true);
	const handleWarmIdentify = warmIdentifyDialog;
	const handleWarmRefresh = warmRefreshAction;
	const handleRefreshMetadata = refreshMetadataAction;
	const handleRefreshImages = refreshImagesAction;

	return {
		identifyOpen,
		setIdentifyOpen,
		isInteracted,
		handleInteract,
		canEdit,
		canRefresh,
		suggestion,
		isSuggestionLoading,
		isOnWatchlist,
		isWatchlistPending: watchlistToggle.isPending,
		isMarkingWatched: isMarkingWatched || isUnmarkingWatched,
		isWatched,
		handleMarkWatched,
		handleMarkUnwatched,
		handleAddToWatchlist,
		handleCopyLink,
		handleCopyId,
		handleOpenFileDetails,
		handleOpenIdentify,
		handleWarmIdentify,
		handleWarmRefresh,
		handleRefreshMetadata,
		handleRefreshImages,
	};
}
