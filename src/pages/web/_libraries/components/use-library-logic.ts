import type { MetadataGroupBy, MetadataResolutionFilter, MetadataType } from "@reelvault/sdk";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { useLibraryGenres, type UseLibraryMetadataInfiniteFilters } from "@/client/hooks/use-library-metadata";
import { useLibraryViewPreferences } from "@/client/hooks/use-library-view-preferences";
import { useMetadataFacets } from "@/client/hooks/use-metadata-facets";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { facetFilters, parseResolutionFilter } from "@/utils/catalog-filters";
import {
	DEFAULT_LIBRARY_VIEW_PREFERENCES,
	defaultTypeForLibrary,
	LIBRARY_DEFAULT_SORT_BY_VALUES as LIBRARY_SORT_BY_VALUES,
	LIBRARY_DEFAULT_SORT_ORDER_VALUES as LIBRARY_SORT_ORDER_VALUES,
	type LibrarySortBy,
	type LibrarySortOrder,
} from "@/utils/library-view-preferences";
import { addedFromLast7Days } from "@/utils/new-in-7-days";

import {
	isDefaultRatingRange,
	LIBRARY_RATING_MAX,
	LIBRARY_RATING_MIN,
	type LibraryRatingRange,
	normalizeRatingRange,
	ratingRangeFromParams,
} from "./library-rating";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_MIN = 1900;
const LIBRARY_LETTER_PATTERN = /^[A-Z#]$/;

export type { LibrarySortBy, LibrarySortOrder };
export { LIBRARY_SORT_BY_VALUES, LIBRARY_SORT_ORDER_VALUES };

export const LIBRARY_WATCHED_VALUES = ["all", "watched", "unwatched", "in_progress"] as const;
export const LIBRARY_RATING_VALUES = ["all", "liked", "disliked", "unrated"] as const;
export const LIBRARY_GROUP_BY_VALUES: readonly MetadataGroupBy[] = ["none", "decade", "genre"];

export type LibraryWatchedFilter = (typeof LIBRARY_WATCHED_VALUES)[number];
export type LibraryRatingFilter = (typeof LIBRARY_RATING_VALUES)[number];

const DURATION_SLIDER_MIN = 0;
const DURATION_SLIDER_MAX = 240;

const LIBRARY_FACETS = ["genre", "year", "decade", "watched", "rating", "resolution", "audioLanguage", "subtitleLanguage"] as const;

export function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
	return values.some((candidate) => candidate === value);
}

type ReadString = (key: string) => string | null;
type ReadNumber = (key: string) => number | null;
type LibraryDefaults = ReturnType<typeof useLibraryViewPreferences>["defaultFilters"];

function omitDefault<T>(value: T, defaultValue: T): T | undefined {
	return value === defaultValue ? undefined : value;
}

function omitEmpty(value: string): string | undefined {
	return value === "" ? undefined : value;
}

function readEnumFilters(readString: ReadString, defaults: LibraryDefaults) {
	const rawSortBy = readString("sortBy");
	const rawSortOrder = readString("sortOrder");
	const rawWatched = readString("watched");
	const rawRating = readString("rating");
	const rawGroupBy = readString("groupBy");

	return {
		initialSortBy: isOneOf(LIBRARY_SORT_BY_VALUES, rawSortBy) ? rawSortBy : defaults.sortBy,
		initialSortOrder: isOneOf(LIBRARY_SORT_ORDER_VALUES, rawSortOrder) ? rawSortOrder : defaults.sortOrder,
		initialWatchedStatus: isOneOf(LIBRARY_WATCHED_VALUES, rawWatched) ? rawWatched : "all",
		initialUserRating: isOneOf(LIBRARY_RATING_VALUES, rawRating) ? rawRating : "all",
		initialGroupBy: isOneOf(LIBRARY_GROUP_BY_VALUES, rawGroupBy) ? rawGroupBy : "none",
		initialFoldersFirst: readString("foldersFirst") === "true",
		initialUnwatchedFirst: readString("unwatchedFirst") === "true",
		initialNewIn7Days: readString("newIn7Days") === "true",
	};
}

function readRangeFilters(readNumber: ReadNumber, readString: ReadString, defaults: LibraryDefaults) {
	return {
		initialYearFrom: readNumber("yearFrom") ?? YEAR_MIN,
		initialYearTo: readNumber("yearTo") ?? CURRENT_YEAR,
		initialRatingRange: ratingRangeFromParams(readString("ratingFrom"), readString("ratingTo")),
		initialGenres: readString("genres")?.split(",").filter(Boolean) ?? [...defaults.genreIds],
		initialDuration: [readNumber("durationMin") ?? DURATION_SLIDER_MIN, readNumber("durationMax") ?? DURATION_SLIDER_MAX] as [
			number,
			number,
		],
	};
}

function readTextFilters(readString: ReadString) {
	const rawLetter = readString("letter");

	return {
		initialLetter: rawLetter && LIBRARY_LETTER_PATTERN.test(rawLetter.toUpperCase()) ? rawLetter.toUpperCase() : "",
		initialDecade: readString("decade") ?? "",
		initialResolution: parseResolutionFilter(readString("resolution")),
		initialAudioLanguage: readString("audioLanguage") ?? "",
		initialSubtitleLanguage: readString("subtitleLanguage") ?? "",
	};
}

/** Typed readers over one raw search record; every consumer re-validates before use. */
function searchParamReaders(params: Record<string, unknown>): { readString: ReadString; readNumber: ReadNumber } {
	const readString = (key: string): string | null => {
		const value = params[key];
		if (typeof value === "string") return value;

		if (value === null || value === undefined) return null;

		return typeof value === "number" || typeof value === "boolean" ? String(value) : null;
	};
	const readNumber = (key: string): number | null => {
		const raw = params[key];
		const value = Number(raw);

		return raw !== undefined && raw !== null && raw !== "" && Number.isFinite(value) ? value : null;
	};

	return { readString, readNumber };
}

function useLibrarySearchParams() {
	const { search } = useLocation();
	// The route validateSearch schemas keep these params as plain strings;
	// every consumer below re-validates before use.
	const params: Record<string, unknown> = search;

	return searchParamReaders(params);
}

/**
 * The server filters the library page sends on its first render for a URL
 * search: the same readers and the same omissions `useLibraryLogic` builds
 * its initial state from, so a route loader can prefetch the entry the page
 * will read on a filtered deep link. `defaults` are the profile's library
 * defaults (loaders pass the cached profile's via `cachedLibraryDefaults`,
 * stock ones when no profile is cached yet) — absent URL params seed from
 * them exactly as the mounted page seeds. The
 * `newIn7Days` bound is captured per call, so that one case still differs
 * from the page's own bound by the time between loader and mount.
 */
export function libraryFiltersFromSearch(
	search: Record<string, unknown>,
	type: MetadataType,
	defaults: LibraryDefaults = DEFAULT_LIBRARY_VIEW_PREFERENCES.defaultFilters,
): UseLibraryMetadataInfiniteFilters {
	const { readString, readNumber } = searchParamReaders(search);
	const enums = readEnumFilters(readString, defaults);
	const ranges = readRangeFilters(readNumber, readString, defaults);
	const texts = readTextFilters(readString);
	const ratingBounds = isDefaultRatingRange(ranges.initialRatingRange) ? ([undefined, undefined] as const) : ranges.initialRatingRange;

	return {
		type: defaultTypeForLibrary(defaults.type, type),
		q: omitEmpty(readString("q") ?? ""),
		startsWith: omitEmpty(texts.initialLetter),
		yearFrom: omitDefault(ranges.initialYearFrom, YEAR_MIN),
		yearTo: omitDefault(ranges.initialYearTo, CURRENT_YEAR),
		ratingFrom: ratingBounds[0],
		ratingTo: ratingBounds[1],
		genreIds: omitEmpty(ranges.initialGenres.join(",")),
		minDurationMinutes: omitDefault(ranges.initialDuration[0], DURATION_SLIDER_MIN),
		maxDurationMinutes: omitDefault(ranges.initialDuration[1], DURATION_SLIDER_MAX),
		watchedStatus: enums.initialWatchedStatus === "all" ? undefined : enums.initialWatchedStatus,
		userRating: enums.initialUserRating === "all" ? undefined : enums.initialUserRating,
		decade: omitEmpty(texts.initialDecade) === undefined ? undefined : Number(texts.initialDecade),
		resolution: texts.initialResolution === "" ? undefined : texts.initialResolution,
		audioLanguage: omitEmpty(texts.initialAudioLanguage),
		subtitleLanguage: omitEmpty(texts.initialSubtitleLanguage),
		addedFrom: enums.initialNewIn7Days ? addedFromLast7Days() : undefined,
		sortBy: enums.initialSortBy,
		sortOrder: enums.initialSortOrder,
		groupBy: enums.initialGroupBy,
		foldersFirst: enums.initialFoldersFirst,
		unwatchedFirst: enums.initialUnwatchedFirst,
	};
}

export interface LibraryFilterState {
	debouncedSearch: string;
	sortBy: LibrarySortBy;
	sortOrder: LibrarySortOrder;
	debouncedRange: [number, number];
	debouncedRatingRange: LibraryRatingRange;
	selectedGenresForFilter: string[];
	debouncedDurationRange: [number, number];
	watchedStatus: LibraryWatchedFilter;
	userRating: LibraryRatingFilter;
	letter: string;
	decade: string;
	resolution: MetadataResolutionFilter | "";
	audioLanguage: string;
	subtitleLanguage: string;
	groupBy: MetadataGroupBy;
	foldersFirst: boolean;
	unwatchedFirst: boolean;
	newIn7Days: boolean;
}

// Library filters own their keys of the route's query string — every managed
// param is set or explicitly dropped (undefined); foreign params pass through.
export function buildLibrarySearch<TSearch extends object>(
	prev: TSearch,
	filters: LibraryFilterState,
): TSearch & Record<string, string | undefined> {
	return {
		...prev,
		q: filters.debouncedSearch === "" ? undefined : filters.debouncedSearch,
		sortBy: filters.sortBy !== "title" ? filters.sortBy : undefined,
		sortOrder: filters.sortOrder !== "asc" ? filters.sortOrder : undefined,
		yearFrom: filters.debouncedRange[0] !== YEAR_MIN ? String(filters.debouncedRange[0]) : undefined,
		yearTo: filters.debouncedRange[1] !== CURRENT_YEAR ? String(filters.debouncedRange[1]) : undefined,
		ratingFrom: isDefaultRatingRange(filters.debouncedRatingRange) ? undefined : String(filters.debouncedRatingRange[0]),
		ratingTo: isDefaultRatingRange(filters.debouncedRatingRange) ? undefined : String(filters.debouncedRatingRange[1]),
		genres: filters.selectedGenresForFilter.length > 0 ? filters.selectedGenresForFilter.join(",") : undefined,
		durationMin: filters.debouncedDurationRange[0] !== DURATION_SLIDER_MIN ? String(filters.debouncedDurationRange[0]) : undefined,
		durationMax: filters.debouncedDurationRange[1] !== DURATION_SLIDER_MAX ? String(filters.debouncedDurationRange[1]) : undefined,
		watched: filters.watchedStatus !== "all" ? filters.watchedStatus : undefined,
		rating: filters.userRating !== "all" ? filters.userRating : undefined,
		letter: filters.letter === "" ? undefined : filters.letter,
		decade: filters.decade === "" ? undefined : filters.decade,
		resolution: filters.resolution === "" ? undefined : filters.resolution,
		audioLanguage: filters.audioLanguage === "" ? undefined : filters.audioLanguage,
		subtitleLanguage: filters.subtitleLanguage === "" ? undefined : filters.subtitleLanguage,
		groupBy: filters.groupBy === "none" ? undefined : filters.groupBy,
		foldersFirst: filters.foldersFirst ? "true" : undefined,
		unwatchedFirst: filters.unwatchedFirst ? "true" : undefined,
		newIn7Days: filters.newIn7Days ? "true" : undefined,
	};
}

export function useLibraryLogic(libraryId: string, type: MetadataType) {
	const navigate = useNavigate();
	const { readString, readNumber } = useLibrarySearchParams();
	// A navbar quick-access click carries a fresh preset marker in the history
	// state; the reseed effect below applies it without remounting this hook.
	const preset = useLocation({ select: (location) => location.state.libraryPreset });
	const previousPresetRef = useRef(preset);
	// Bumped by the reseed effect below in the same batch as the reseeded
	// states, and passed as the debounce priming key: the commit that first
	// carries the preset values is the one that primes, so the grid adopts
	// them immediately instead of trailing the toolbar by the debounce delay.
	const [presetPrimeKey, setPresetPrimeKey] = useState(0);
	// URL params win; the profile defaults only seed params that are absent. The
	// values stay local to this mount so changing a default never refilters an
	// already open library behind the user's back.
	const defaults = useLibraryViewPreferences().defaultFilters;

	const {
		initialSortBy,
		initialSortOrder,
		initialWatchedStatus,
		initialUserRating,
		initialGroupBy,
		initialFoldersFirst,
		initialUnwatchedFirst,
		initialNewIn7Days,
	} = readEnumFilters(readString, defaults);
	const { initialYearFrom, initialYearTo, initialRatingRange, initialGenres, initialDuration } = readRangeFilters(
		readNumber,
		readString,
		defaults,
	);
	const { initialLetter, initialDecade, initialResolution, initialAudioLanguage, initialSubtitleLanguage } = readTextFilters(readString);

	const [searchTerm, setSearchTerm] = useState(() => readString("q") ?? "");
	const [range, setRange] = useState<[number, number]>([initialYearFrom, initialYearTo]);
	const [ratingRange, setRatingRangeState] = useState<LibraryRatingRange>(initialRatingRange);
	const setRatingRange = (value: LibraryRatingRange) => setRatingRangeState(normalizeRatingRange(value));
	const [selectedGenresForFilter, setSelectedGenresForFilter] = useState<string[]>(initialGenres);
	const [sortBy, setSortBy] = useState<LibrarySortBy>(initialSortBy);
	const [sortOrder, setSortOrder] = useState<LibrarySortOrder>(initialSortOrder);
	const [durationRange, setDurationRange] = useState<[number, number]>(initialDuration);
	const [watchedStatus, setWatchedStatus] = useState<LibraryWatchedFilter>(initialWatchedStatus);
	const [userRating, setUserRating] = useState<LibraryRatingFilter>(initialUserRating);
	const [activeLetter, setActiveLetter] = useState(initialLetter);
	const [decade, setDecade] = useState(initialDecade);
	const [resolution, setResolution] = useState(initialResolution);
	const [audioLanguage, setAudioLanguage] = useState(initialAudioLanguage);
	const [subtitleLanguage, setSubtitleLanguage] = useState(initialSubtitleLanguage);
	const [groupBy, setGroupBy] = useState<MetadataGroupBy>(initialGroupBy);
	const [foldersFirst, setFoldersFirst] = useState(initialFoldersFirst);
	const [unwatchedFirst, setUnwatchedFirst] = useState(initialUnwatchedFirst);
	const [newIn7Days, setNewIn7DaysState] = useState(initialNewIn7Days);
	// The bound is a fact sent to the server, not a URL filter: one value per mount/toggle
	// keeps the query key stable and avoids a client-side date scan.
	const [addedFrom, setAddedFrom] = useState<string | undefined>(() => (initialNewIn7Days ? addedFromLast7Days() : undefined));
	const setNewIn7Days = (value: boolean) => {
		setNewIn7DaysState(value);
		setAddedFrom(value ? addedFromLast7Days() : undefined);
	};

	// A fresh preset marker means the URL now carries a navbar preset: reseed
	// every filter state from it in place. The guard is by marker value, so the
	// write-back below (which preserves history state) never loops into a
	// reseed, and plain back/forward search changes leave the states alone.
	useEffect(() => {
		if (previousPresetRef.current === preset) return;
		previousPresetRef.current = preset;

		setPresetPrimeKey((key) => key + 1);
		setSearchTerm(readString("q") ?? "");
		setRange([initialYearFrom, initialYearTo]);
		setRatingRangeState(initialRatingRange);
		setSelectedGenresForFilter([...initialGenres]);
		setSortBy(initialSortBy);
		setSortOrder(initialSortOrder);
		setDurationRange([...initialDuration]);
		setWatchedStatus(initialWatchedStatus);
		setUserRating(initialUserRating);
		setActiveLetter(initialLetter);
		setDecade(initialDecade);
		setResolution(initialResolution);
		setAudioLanguage(initialAudioLanguage);
		setSubtitleLanguage(initialSubtitleLanguage);
		setGroupBy(initialGroupBy);
		setFoldersFirst(initialFoldersFirst);
		setUnwatchedFirst(initialUnwatchedFirst);
		setNewIn7DaysState(initialNewIn7Days);
		setAddedFrom(initialNewIn7Days ? addedFromLast7Days() : undefined);
	}, [
		preset,
		readString,
		initialYearFrom,
		initialYearTo,
		initialRatingRange,
		initialGenres,
		initialDuration,
		initialSortBy,
		initialSortOrder,
		initialWatchedStatus,
		initialUserRating,
		initialGroupBy,
		initialFoldersFirst,
		initialUnwatchedFirst,
		initialNewIn7Days,
		initialLetter,
		initialDecade,
		initialResolution,
		initialAudioLanguage,
		initialSubtitleLanguage,
	]);

	// 500 ms matches the app-wide search debounce (global search, admin pages) —
	// a shorter window fires requests mid-word while the user is still typing.
	const debouncedSearch = useDebounce({ value: searchTerm, delay: 500, primeKey: presetPrimeKey });
	const debouncedRange = useDebounce({ value: range, delay: 300, primeKey: presetPrimeKey });
	const debouncedRatingRange = useDebounce({ value: ratingRange, delay: 300, primeKey: presetPrimeKey });
	const debouncedDurationRange = useDebounce({ value: durationRange, delay: 300, primeKey: presetPrimeKey });
	const genresQuery = useLibraryGenres();
	const availableGenres = genresQuery.data?.data ?? [];

	useEffect(() => {
		// Library filters own their keys of the route's query string — every managed
		// param is set or explicitly dropped (undefined); foreign params pass through.
		// viewTransition off: filter typing must not cross-fade.
		detach(
			navigate({
				// "." keeps the shared hook on whichever library route (/movies, /series)
				// is current, so search is typed against that route's filter schema.
				to: ".",
				search: (prev) =>
					buildLibrarySearch(prev, {
						debouncedSearch,
						sortBy,
						sortOrder,
						debouncedRange,
						debouncedRatingRange,
						selectedGenresForFilter,
						debouncedDurationRange,
						watchedStatus,
						userRating,
						letter: activeLetter,
						decade,
						resolution,
						audioLanguage,
						subtitleLanguage,
						groupBy,
						foldersFirst,
						unwatchedFirst,
						newIn7Days,
					}),
				replace: true,
				// Keep the history state (the navbar's preset marker), so writing filters does not remount the page.
				state: true,
				// Filters are applied from the sticky toolbar while scrolled down the grid;
				// the router's default scroll reset would jump the page back to the top.
				resetScroll: false,
				viewTransition: false,
			}),
		);
	}, [
		debouncedSearch,
		sortBy,
		sortOrder,
		debouncedRange,
		debouncedRatingRange,
		selectedGenresForFilter,
		debouncedDurationRange,
		watchedStatus,
		userRating,
		activeLetter,
		decade,
		resolution,
		audioLanguage,
		subtitleLanguage,
		groupBy,
		foldersFirst,
		unwatchedFirst,
		newIn7Days,
		navigate,
	]);

	const ratingBounds = isDefaultRatingRange(debouncedRatingRange)
		? [undefined, undefined]
		: [debouncedRatingRange[0], debouncedRatingRange[1]];
	const serverFilters = {
		type: defaultTypeForLibrary(defaults.type, type),
		q: omitEmpty(debouncedSearch),
		startsWith: omitEmpty(activeLetter),
		yearFrom: omitDefault(debouncedRange[0], YEAR_MIN),
		yearTo: omitDefault(debouncedRange[1], CURRENT_YEAR),
		ratingFrom: ratingBounds[0],
		ratingTo: ratingBounds[1],
		genreIds: omitEmpty(selectedGenresForFilter.join(",")),
		minDurationMinutes: omitDefault(debouncedDurationRange[0], DURATION_SLIDER_MIN),
		maxDurationMinutes: omitDefault(debouncedDurationRange[1], DURATION_SLIDER_MAX),
		watchedStatus: watchedStatus === "all" ? undefined : watchedStatus,
		userRating: userRating === "all" ? undefined : userRating,
		decade: omitEmpty(decade) === undefined ? undefined : Number(decade),
		resolution: resolution === "" ? undefined : resolution,
		audioLanguage: omitEmpty(audioLanguage),
		subtitleLanguage: omitEmpty(subtitleLanguage),
		addedFrom,
	};
	// Grouping and folder order change ordering only, so they never reach the facet counts.
	const filters = { ...serverFilters, sortBy, sortOrder, groupBy, foldersFirst, unwatchedFirst };
	const facetsQuery = useMetadataFacets(facetFilters({ ...serverFilters, libraryIds: libraryId, type }), LIBRARY_FACETS);

	const resetFilters = () => {
		setRange([YEAR_MIN, CURRENT_YEAR]);
		setRatingRange([LIBRARY_RATING_MIN, LIBRARY_RATING_MAX]);
		setDurationRange([DURATION_SLIDER_MIN, DURATION_SLIDER_MAX]);
		setSelectedGenresForFilter([...defaults.genreIds]);
		setWatchedStatus("all");
		setUserRating("all");
		setActiveLetter("");
		setDecade("");
		setResolution("");
		setAudioLanguage("");
		setSubtitleLanguage("");
		setGroupBy("none");
		setFoldersFirst(false);
		setUnwatchedFirst(false);
		setNewIn7Days(false);
		setSortBy(defaults.sortBy);
		setSortOrder(defaults.sortOrder);
	};

	const activeFilterValues = [
		serverFilters.q,
		serverFilters.startsWith,
		serverFilters.yearFrom,
		serverFilters.yearTo,
		serverFilters.ratingFrom,
		serverFilters.ratingTo,
		serverFilters.genreIds,
		serverFilters.minDurationMinutes,
		serverFilters.maxDurationMinutes,
		serverFilters.watchedStatus,
		serverFilters.userRating,
		serverFilters.decade,
		serverFilters.resolution,
		serverFilters.audioLanguage,
		serverFilters.subtitleLanguage,
		serverFilters.addedFrom,
	];
	const hasActiveFilters = activeFilterValues.some((value) => value !== undefined && value !== "");

	return {
		state: {
			searchTerm,
			hasActiveFilters,
			range,
			ratingRange,
			selectedGenresForFilter,
			sortBy,
			sortOrder,
			durationRange,
			watchedStatus,
			userRating,
			activeLetter,
			decade,
			resolution,
			audioLanguage,
			subtitleLanguage,
			groupBy,
			foldersFirst,
			unwatchedFirst,
			newIn7Days,
		},
		filters,
		actions: {
			setSearchTerm,
			setRange,
			setRatingRange,
			setSelectedGenresForFilter,
			setSortBy,
			setSortOrder,
			setDurationRange,
			setWatchedStatus,
			setUserRating,
			setActiveLetter,
			setDecade,
			setResolution,
			setAudioLanguage,
			setSubtitleLanguage,
			setGroupBy,
			setFoldersFirst,
			setUnwatchedFirst,
			setNewIn7Days,
			resetFilters,
		},
		data: {
			availableGenres,
			facetCounts: facetsQuery.data,
			yearRange: { min: YEAR_MIN, max: CURRENT_YEAR },
			ratingRange: { min: LIBRARY_RATING_MIN, max: LIBRARY_RATING_MAX },
			durationRange: { min: DURATION_SLIDER_MIN, max: DURATION_SLIDER_MAX },
		},
	};
}
