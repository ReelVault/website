import type { MetadataState } from "@reelvault/sdk";
import { useState } from "react";

import { usePlaybackSuggestion } from "@/client/hooks/use-me-playback";
import { useTitleState } from "@/client/hooks/use-title-state";
import { preloadIdentifyDialog } from "@/components/lazy-dialog-preloads";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { copyEntityLink, copyToClipboard } from "@/utils/clipboard-utils";

import { useMetadataCardActionsContext } from "./metadata-card-actions-context";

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

/**
 * Per-card view over the grid action host (see metadata-card-actions-provider):
 * dialog/interaction state stays local to the card, and every mutation,
 * permission and title-state read is shared — dispatch goes through
 * `run(action, id)`, pending state is keyed by this card's id.
 */
export function useMetadataCardActions(metadata: MetadataCardTarget) {
	const actions = useMetadataCardActionsContext();
	const [identifyOpen, setIdentifyOpen] = useState(false);
	const [isInteracted, setIsInteracted] = useState(false);

	const { data: streamData, isLoading: isSuggestionLoading } = usePlaybackSuggestion(metadata.id, {
		enabled: isInteracted,
	});
	const suggestion = streamData?.suggestion;

	const titleState = useTitleState(metadata.id, metadata.state);
	const isOnWatchlist = titleState?.inDefaultList ?? false;
	const isWatched = titleState?.status === "watched";

	const handleInteract = () => {
		if (!isInteracted) setIsInteracted(true);
	};

	return {
		identifyOpen,
		setIdentifyOpen,
		isInteracted,
		handleInteract,
		canEdit: actions.canEdit,
		canRefresh: actions.canRefresh,
		hideRatingOverlay: actions.hideRatingOverlay,
		suggestion,
		isSuggestionLoading,
		isOnWatchlist,
		isWatchlistPending: actions.isWatchlistPendingFor(metadata.id),
		isMarkingWatched: actions.isMarkingWatchedFor(metadata.id),
		isRefreshingMetadata: actions.isRefreshingMetadataFor(metadata.id),
		isRefreshingImages: actions.isRefreshingImagesFor(metadata.id),
		isWatched,
		handleMarkWatched: () => actions.run("markWatched", metadata.id),
		handleMarkUnwatched: () => actions.run("markUnwatched", metadata.id),
		handleAddToWatchlist: () => actions.run("toggleWatchlist", metadata.id),
		handleCopyLink: () => actions.run("copyLink", metadata.id),
		handleCopyId: () => actions.run("copyId", metadata.id),
		// The file list is a full page now, so the card navigates instead of opening a dialog.
		handleOpenFileDetails: () => actions.run("openFileDetails", metadata.id),
		handleOpenIdentify: () => setIdentifyOpen(true),
		handleWarmIdentify: warmIdentifyDialog,
		handleWarmRefresh: () => actions.run("warmRefresh", metadata.id),
		handleRefreshMetadata: () => actions.run("refreshMetadata", metadata.id),
		handleRefreshImages: () => actions.run("refreshImages", metadata.id),
	};
}
