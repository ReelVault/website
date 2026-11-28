import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { startTransition, useState } from "react";
import { reelvault } from "@/client/client";
import { useRefreshMetadata, useRefreshMetadataImages } from "@/client/hooks/use-admin-metadata";
import { usePlaybackMutations, usePlaybackSuggestion } from "@/client/hooks/use-me-playback";
import { useViewer } from "@/client/hooks/use-viewer";
import { useIsOnWatchlist, useWatchlistToggle } from "@/client/hooks/use-watchlist";
import { mePlaybackKeys } from "@/client/utils/query-keys";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { copyEntityLink, copyToClipboard } from "@/utils/clipboard-utils";
import { toast } from "@/utils/toast-facade";

interface MetadataCardTarget {
	id: string;
	title: string;
}

/** Copies the public details link of a title. */
export function copyTitleLink(metadataId: string): void {
	detach(copyEntityLink(`/details/${metadataId}`, m.components_collection_card_title_link()));
}

/** Copies the id of a title. */
export function copyTitleId(metadataId: string): void {
	detach(copyToClipboard(metadataId, m.components_copy_metadata_id()));
}

export function useMetadataCardActions(metadata: MetadataCardTarget) {
	const navigate = useNavigate();
	const [identifyOpen, setIdentifyOpen] = useState(false);
	const [isInteracted, setIsInteracted] = useState(false);

	// Cards have no per-item action block; the viewer is the only source of permissions.
	const { hasPermission } = useViewer();
	const canEdit = hasPermission("metadata.edit");
	const canRefresh = hasPermission("metadata.refresh");

	const { data: streamData, isLoading: isSuggestionLoading } = usePlaybackSuggestion(metadata.id, {
		enabled: isInteracted,
	});
	const suggestion = streamData?.suggestion;
	const { isOnWatchlist } = useIsOnWatchlist(metadata.id);
	const watchlistToggle = useWatchlistToggle();

	const queryClient = useQueryClient();
	const { markAsWatched, isMarkingWatched } = usePlaybackMutations(metadata.id);

	const refreshMetadataMutation = useRefreshMetadata();
	const refreshImagesMutation = useRefreshMetadataImages();

	const handleMarkWatched = (): void => {
		// Transition consumes the async lookup + mutation without a floating chain.
		startTransition(async () => {
			let mediaFileId = suggestion?.mediaFileId;
			if (!mediaFileId) {
				try {
					const result = await queryClient.query({
						queryKey: mePlaybackKeys.suggestions(metadata.id),
						queryFn: () => reelvault.me.getPlaybackSuggestions(metadata.id),
					});
					mediaFileId = result.suggestion?.mediaFileId;
				} catch {
					// No cached suggestion available — fall through to the "no video" toast.
				}
			}

			if (mediaFileId) {
				await markAsWatched({ mediaFileId });
			} else {
				toast.error(m.components_no_video_file_to_mark());
			}
		});
	};

	const handleAddToWatchlist = (): void => {
		const nextState = !isOnWatchlist;
		watchlistToggle.mutate(metadata.id, {
			onSuccess: () =>
				toast.success(nextState ? m.components_metadata_card_added_to_list() : m.components_metadata_card_removed_from_list()),
		});
	};

	const handleCopyLink = () => copyTitleLink(metadata.id);
	const handleCopyId = () => copyTitleId(metadata.id);

	const handleInteract = () => {
		if (!isInteracted) setIsInteracted(true);
	};

	// The file list is a full page now, so the card navigates instead of opening a dialog.
	const handleOpenFileDetails = () => detach(navigate({ to: "/media-files/$id", params: { id: metadata.id } }));
	const handleOpenIdentify = () => setIdentifyOpen(true);
	const handleRefreshMetadata = () => refreshMetadataMutation.mutate(metadata.id);
	const handleRefreshImages = () => refreshImagesMutation.mutate(metadata.id);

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
		isMarkingWatched,
		handleMarkWatched,
		handleAddToWatchlist,
		handleCopyLink,
		handleCopyId,
		handleOpenFileDetails,
		handleOpenIdentify,
		handleRefreshMetadata,
		handleRefreshImages,
	};
}
