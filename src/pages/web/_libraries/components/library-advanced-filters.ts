import type { MetadataGroupBy, MetadataResolutionFilter } from "@reelvault/sdk";

import type { LibraryRatingFilter, LibraryWatchedFilter } from "./use-library-logic";

/** The filters that live behind the toolbar's single "More filters" disclosure. */
export interface AdvancedFilterState {
	decade: string;
	resolution: MetadataResolutionFilter | "";
	audioLanguage: string;
	subtitleLanguage: string;
	durationRange: readonly [number, number];
	durationBounds: { min: number; max: number };
	watchedStatus: LibraryWatchedFilter;
	userRating: LibraryRatingFilter;
	activeLetter: string;
	groupBy: MetadataGroupBy;
	foldersFirst: boolean;
	unwatchedFirst: boolean;
	newIn7Days: boolean;
}

/** One badge per active advanced filter, matching the removable chips below the toolbar. */
export function countAdvancedFilters(state: AdvancedFilterState): number {
	let count = 0;
	if (state.decade) count++;
	if (state.resolution) count++;
	if (state.audioLanguage) count++;
	if (state.subtitleLanguage) count++;
	if (state.durationRange[0] !== state.durationBounds.min || state.durationRange[1] !== state.durationBounds.max) count++;
	if (state.watchedStatus !== "all") count++;
	if (state.userRating !== "all") count++;
	if (state.activeLetter) count++;
	if (state.groupBy !== "none") count++;
	if (state.foldersFirst) count++;
	if (state.unwatchedFirst) count++;
	if (state.newIn7Days) count++;

	return count;
}
