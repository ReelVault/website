import { describe, expect, test } from "bun:test";

import { countAdvancedFilters } from "@/pages/web/_libraries/components/library-advanced-filters";
import type { LibraryToolbarProps } from "@/pages/web/_libraries/components/library-toolbar";

const noop = () => undefined;

function props(patch: Partial<LibraryToolbarProps> = {}): LibraryToolbarProps {
	return {
		view: "grid",
		cardSize: "normal",
		setView: noop,
		setCardSize: noop,
		libraryName: "Movies",
		totalItems: 3,
		searchTerm: "",
		setSearchTerm: noop,
		genres: [{ id: "genre-1", name: "Drama" }],
		facetCounts: undefined,
		selectedGenres: [],
		setSelectedGenres: noop,
		range: [1900, 2026],
		setRange: noop,
		yearRange: { min: 1900, max: 2026 },
		ratingRange: [0, 10],
		setRatingRange: noop,
		ratingRangeBounds: { min: 0, max: 10 },
		durationRange: [0, 240],
		setDurationRange: noop,
		durationBounds: { min: 0, max: 240 },
		watchedStatus: "all",
		setWatchedStatus: noop,
		userRating: "all",
		setUserRating: noop,
		activeLetter: "",
		setActiveLetter: noop,
		decade: "",
		setDecade: noop,
		resolution: "",
		setResolution: noop,
		audioLanguage: "",
		setAudioLanguage: noop,
		subtitleLanguage: "",
		setSubtitleLanguage: noop,
		groupBy: "none",
		setGroupBy: noop,
		foldersFirst: false,
		setFoldersFirst: noop,
		unwatchedFirst: false,
		setUnwatchedFirst: noop,
		newIn7Days: false,
		setNewIn7Days: noop,
		sortBy: "title",
		setSortBy: noop,
		sortOrder: "asc",
		setSortOrder: noop,
		onReset: noop,
		...patch,
	};
}

describe("advanced filter disclosure", () => {
	test("every advanced control contributes one badge", () => {
		expect(countAdvancedFilters(props())).toBe(0);
		expect(
			countAdvancedFilters(
				props({
					decade: "2020",
					resolution: "1080p",
					audioLanguage: "en",
					subtitleLanguage: "pl",
					durationRange: [20, 120],
					watchedStatus: "watched",
					userRating: "liked",
					activeLetter: "A",
					groupBy: "decade",
					foldersFirst: true,
					unwatchedFirst: true,
					newIn7Days: true,
				}),
			),
		).toBe(12);
	});
});
