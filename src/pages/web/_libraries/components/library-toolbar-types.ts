import type { FacetResults, MetadataGroupBy, MetadataResolutionFilter } from "@reelvault/sdk";

import type { LibraryCardSize, LibraryViewMode } from "@/utils/library-view-preferences";

import type { LibraryRatingRange } from "./library-rating";
import type { LibraryRatingFilter, LibrarySortBy, LibrarySortOrder, LibraryWatchedFilter } from "./use-library-logic";

export interface LibraryToolbarProps {
	view: LibraryViewMode;
	cardSize: LibraryCardSize;
	setView: (value: LibraryViewMode) => void;
	setCardSize: (value: LibraryCardSize) => void;
	libraryName: string;
	totalItems: number;
	searchTerm: string;
	setSearchTerm: (value: string) => void;
	genres: Array<{ id: string; name: string }>;
	facetCounts?: FacetResults;
	selectedGenres: string[];
	setSelectedGenres: (value: string[]) => void;
	range: [number, number];
	setRange: (value: [number, number]) => void;
	yearRange: { min: number; max: number };
	ratingRange: LibraryRatingRange;
	setRatingRange: (value: LibraryRatingRange) => void;
	ratingRangeBounds: { min: number; max: number };
	durationRange: [number, number];
	setDurationRange: (value: [number, number]) => void;
	durationBounds: { min: number; max: number };
	watchedStatus: LibraryWatchedFilter;
	setWatchedStatus: (value: LibraryWatchedFilter) => void;
	userRating: LibraryRatingFilter;
	setUserRating: (value: LibraryRatingFilter) => void;
	activeLetter: string;
	setActiveLetter: (value: string) => void;
	decade: string;
	setDecade: (value: string) => void;
	resolution: MetadataResolutionFilter | "";
	setResolution: (value: MetadataResolutionFilter | "") => void;
	audioLanguage: string;
	setAudioLanguage: (value: string) => void;
	subtitleLanguage: string;
	setSubtitleLanguage: (value: string) => void;
	groupBy: MetadataGroupBy;
	setGroupBy: (value: MetadataGroupBy) => void;
	foldersFirst: boolean;
	setFoldersFirst: (value: boolean) => void;
	unwatchedFirst: boolean;
	setUnwatchedFirst: (value: boolean) => void;
	newIn7Days: boolean;
	setNewIn7Days: (value: boolean) => void;
	sortBy: LibrarySortBy;
	setSortBy: (value: LibrarySortBy) => void;
	sortOrder: LibrarySortOrder;
	setSortOrder: (value: LibrarySortOrder) => void;
	onReset: () => void;
}

export interface ActiveChip {
	key: string;
	label: string;
	onRemove: () => void;
}
