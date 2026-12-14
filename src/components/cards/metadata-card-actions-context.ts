import { createContext, useContext } from "react";

/** Every action a metadata card can run through its grid-level host. */
export type MetadataCardAction =
	| "toggleWatchlist"
	| "markWatched"
	| "markUnwatched"
	| "copyLink"
	| "copyId"
	| "openFileDetails"
	| "refreshMetadata"
	| "refreshImages"
	| "warmRefresh";

/**
 * The one action host for a whole grid: mutations, permissions and card
 * preferences are created once by `MetadataCardActionsProvider`, and cards
 * dispatch `run(action, metadataId)` and read pending state keyed by their id.
 */
export interface MetadataCardActionsContextValue {
	run: (action: MetadataCardAction, metadataId: string) => void;
	canEdit: boolean;
	canRefresh: boolean;
	hideRatingOverlay: boolean;
	isWatchlistPendingFor: (metadataId: string) => boolean;
	isMarkingWatchedFor: (metadataId: string) => boolean;
	isRefreshingMetadataFor: (metadataId: string) => boolean;
	isRefreshingImagesFor: (metadataId: string) => boolean;
}

export const MetadataCardActionsContext = createContext<MetadataCardActionsContextValue | null>(null);

/** The grid action host. Cards outside a grid get a private one from `MetadataCard`, so this never expects null. */
export function useMetadataCardActionsContext(): MetadataCardActionsContextValue {
	const context = useContext(MetadataCardActionsContext);
	if (!context) {
		throw new Error("useMetadataCardActionsContext must be used inside MetadataCardActionsProvider (or MetadataCard)");
	}

	return context;
}
