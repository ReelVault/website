import { useState } from "react";
import { facetBuckets, facetOptions } from "@/client/hooks/use-metadata-facets";
import { useRatingScale } from "@/client/hooks/use-rating-scale";
import { PageToolbar } from "@/components/page-toolbar";
import { Sheet } from "@/components/ui/sheet";
import { useOverlayHistory } from "@/hooks/use-overlay-history";
import { m } from "@/paraglide/messages";
import { parseResolutionFilter } from "@/utils/catalog-filters";
import {
	FacetOptionControl,
	GenreFilterControl,
	LetterFilterControl,
	RangeFilterControl,
	RatingFilterControl,
	WatchedFilterControl,
} from "./library-filter-controls";
import { decadeLabel, languageLabel, ratingFilterLabel, resolutionLabel, watchedLabel } from "./library-filter-controls.utils";
import type { LibraryRatingRange } from "./library-rating";
import { isDefaultRatingRange } from "./library-rating";
import { AdvancedFilterSections, GroupingControls } from "./library-toolbar-controls";
import { groupLabel } from "./library-toolbar-labels";
import { LibraryChipRow, LibraryDesktopBar, LibraryMobileChips, LibraryMobileSheet } from "./library-toolbar-panels";
import type { ActiveChip, LibraryToolbarProps } from "./library-toolbar-types";

export type { LibraryToolbarProps } from "./library-toolbar-types";

type RatingScale = ReturnType<typeof useRatingScale>;

function buildActiveChips(props: LibraryToolbarProps, ratingScale: RatingScale, isYearActive: boolean): ActiveChip[] {
	const chips: ActiveChip[] = [];
	const { range, yearRange, durationRange, durationBounds } = props;
	const genreNames = new Map(props.genres.map((genre) => [genre.id, genre.name]));
	const isDurationActive = durationRange[0] !== durationBounds.min || durationRange[1] !== durationBounds.max;

	if (props.selectedGenres.length > 0) {
		chips.push({
			key: "genres",
			label: `${m.web_filter_genre()}: ${props.selectedGenres.map((id) => genreNames.get(id) ?? id).join(", ")}`,
			onRemove: () => props.setSelectedGenres([]),
		});
	}
	if (isYearActive) {
		chips.push({
			key: "year",
			label: m.web_filter_year_range_label({ min: range[0], max: range[1] }),
			onRemove: () => props.setRange([yearRange.min, yearRange.max]),
		});
	}
	if (!isDefaultRatingRange(props.ratingRange)) {
		chips.push({
			key: "ratingRange",
			label: m.web_filter_rating_range({ min: props.ratingRange[0], max: props.ratingRange[1] }),
			onRemove: () => props.setRatingRange([props.ratingRangeBounds.min, props.ratingRangeBounds.max]),
		});
	}
	if (isDurationActive) {
		chips.push({
			key: "duration",
			label: m.web_filter_duration_range({ min: durationRange[0], max: durationRange[1] }),
			onRemove: () => props.setDurationRange([durationBounds.min, durationBounds.max]),
		});
	}
	if (props.watchedStatus !== "all") {
		chips.push({ key: "watched", label: watchedLabel(props.watchedStatus), onRemove: () => props.setWatchedStatus("all") });
	}
	if (props.userRating !== "all") {
		chips.push({
			key: "rating",
			label: `${m.web_my_rating()}: ${ratingFilterLabel(props.userRating, ratingScale)}`,
			onRemove: () => props.setUserRating("all"),
		});
	}
	if (props.activeLetter) {
		chips.push({
			key: "letter",
			label: m.web_filter_letter_chip({ letter: props.activeLetter }),
			onRemove: () => props.setActiveLetter(""),
		});
	}

	const facetChips: Array<[string, string, string, string, (value: string) => void]> = [
		["decade", m.web_filter_decade(), decadeLabel(props.decade), props.decade, props.setDecade],
		[
			"resolution",
			m.web_filter_resolution(),
			resolutionLabel(props.resolution),
			props.resolution,
			(value) => props.setResolution(parseResolutionFilter(value)),
		],
		["audioLanguage", m.web_filter_audio_language(), languageLabel(props.audioLanguage), props.audioLanguage, props.setAudioLanguage],
		[
			"subtitleLanguage",
			m.web_filter_subtitle_language(),
			languageLabel(props.subtitleLanguage),
			props.subtitleLanguage,
			props.setSubtitleLanguage,
		],
	];
	for (const [key, label, displayValue, value, setter] of facetChips) {
		if (value) chips.push({ key, label: `${label}: ${displayValue}`, onRemove: () => setter("") });
	}

	if (props.groupBy !== "none") {
		chips.push({
			key: "groupBy",
			label: `${m.web_library_group_by()}: ${groupLabel(props.groupBy)}`,
			onRemove: () => props.setGroupBy("none"),
		});
	}
	if (props.foldersFirst) {
		chips.push({ key: "foldersFirst", label: m.web_library_folders_first(), onRemove: () => props.setFoldersFirst(false) });
	}
	if (props.unwatchedFirst) {
		chips.push({ key: "unwatchedFirst", label: m.web_library_unwatched_first(), onRemove: () => props.setUnwatchedFirst(false) });
	}
	if (props.newIn7Days) {
		chips.push({ key: "newIn7Days", label: m.web_filter_new_in_7_days(), onRemove: () => props.setNewIn7Days(false) });
	}

	return chips;
}

function yearCountFor(props: LibraryToolbarProps, range: [number, number]): number | undefined {
	if (!props.facetCounts?.year) return undefined;

	return Object.values(props.facetCounts.year).reduce((total, bucket) => {
		const year = Number(bucket.value);

		return year >= range[0] && year <= range[1] ? total + bucket.count : total;
	}, 0);
}

function ratingRangeLabel(value: LibraryRatingRange, bounds: { min: number; max: number }): string {
	return value[0] === bounds.min && value[1] === bounds.max
		? m.web_filter_rating_any()
		: m.web_filter_rating_range({ min: value[0], max: value[1] });
}

function buildToolbarControls(props: LibraryToolbarProps, ratingScale: RatingScale, yearCount: number | undefined) {
	const genreControl = (
		<GenreFilterControl
			genres={props.genres}
			selected={props.selectedGenres}
			onChange={props.setSelectedGenres}
			counts={facetBuckets(props.facetCounts, "genre")}
		/>
	);
	const yearControl = (
		<RangeFilterControl
			id="library-year-range"
			value={props.range}
			onChange={props.setRange}
			bounds={props.yearRange}
			step={1}
			label={([min, max]) => m.web_filter_year_range_label({ min, max })}
			count={yearCount}
		/>
	);
	const ratingRangeControl = (
		<RangeFilterControl
			id="library-rating-range"
			value={props.ratingRange}
			onChange={props.setRatingRange}
			bounds={props.ratingRangeBounds}
			step={0.1}
			precision={1}
			label={([min, max]) => ratingRangeLabel([min, max] as LibraryRatingRange, props.ratingRangeBounds)}
		/>
	);
	const durationControl = (
		<RangeFilterControl
			id="library-duration-range"
			value={props.durationRange}
			onChange={props.setDurationRange}
			bounds={props.durationBounds}
			step={5}
			label={([min, max]) => m.web_filter_duration_range({ min, max })}
		/>
	);
	const watchedControl = (
		<WatchedFilterControl
			value={props.watchedStatus}
			onChange={props.setWatchedStatus}
			counts={facetBuckets(props.facetCounts, "watched")}
		/>
	);
	const ratingControl = (
		<RatingFilterControl
			value={props.userRating}
			onChange={props.setUserRating}
			counts={facetBuckets(props.facetCounts, "rating")}
			scale={ratingScale}
		/>
	);
	const letterControl = <LetterFilterControl value={props.activeLetter} onChange={props.setActiveLetter} />;
	const groupingControl = (
		<GroupingControls
			groupBy={props.groupBy}
			setGroupBy={props.setGroupBy}
			foldersFirst={props.foldersFirst}
			setFoldersFirst={props.setFoldersFirst}
			unwatchedFirst={props.unwatchedFirst}
			setUnwatchedFirst={props.setUnwatchedFirst}
		/>
	);
	const decadeControl = (
		<FacetOptionControl
			options={facetOptions(props.facetCounts, "decade")}
			selected={props.decade}
			onChange={props.setDecade}
			ariaLabel={m.web_filter_decade()}
			labelFor={(option) => decadeLabel(option.value)}
		/>
	);
	const resolutionControl = (
		<FacetOptionControl
			options={facetOptions(props.facetCounts, "resolution")}
			selected={props.resolution}
			onChange={(value) => props.setResolution(parseResolutionFilter(value))}
			ariaLabel={m.web_filter_resolution()}
			labelFor={(option) => resolutionLabel(option.value)}
		/>
	);
	const audioLanguageControl = (
		<FacetOptionControl
			options={facetOptions(props.facetCounts, "audioLanguage")}
			selected={props.audioLanguage}
			onChange={props.setAudioLanguage}
			ariaLabel={m.web_filter_audio_language()}
			labelFor={(option) => languageLabel(option.value)}
		/>
	);
	const subtitleLanguageControl = (
		<FacetOptionControl
			options={facetOptions(props.facetCounts, "subtitleLanguage")}
			selected={props.subtitleLanguage}
			onChange={props.setSubtitleLanguage}
			ariaLabel={m.web_filter_subtitle_language()}
			labelFor={(option) => languageLabel(option.value)}
		/>
	);
	const advancedSections = (
		<AdvancedFilterSections
			decadeControl={decadeControl}
			resolutionControl={resolutionControl}
			audioLanguageControl={audioLanguageControl}
			subtitleLanguageControl={subtitleLanguageControl}
			durationControl={durationControl}
			watchedControl={watchedControl}
			ratingControl={ratingControl}
			letterControl={letterControl}
			groupingControl={groupingControl}
			newIn7Days={props.newIn7Days}
			setNewIn7Days={props.setNewIn7Days}
		/>
	);

	return { genreControl, yearControl, ratingRangeControl, advancedSections };
}

/**
 * Sticky library toolbar: search, one popover per facet, sort, and a row of removable
 * active-filter chips. Popovers own their dismissal (Esc / outside press), so opening a
 * select or dragging a slider inside one never closes the whole filter UI. Below lg the
 * same controls live in a bottom sheet.
 */
export function LibraryToolbar(props: LibraryToolbarProps) {
	const [isSheetOpen, setIsSheetOpen] = useState(false);
	useOverlayHistory(isSheetOpen, () => setIsSheetOpen(false));
	const ratingScale = useRatingScale();

	const isYearActive = props.range[0] !== props.yearRange.min || props.range[1] !== props.yearRange.max;
	const chips = buildActiveChips(props, ratingScale, isYearActive);
	const controls = buildToolbarControls(props, ratingScale, yearCountFor(props, props.range));
	const resultsLabel = m.common_items_count({ count: props.totalItems });

	return (
		<Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
			<PageToolbar>
				<LibraryDesktopBar
					props={props}
					genreControl={controls.genreControl}
					yearControl={controls.yearControl}
					ratingRangeControl={controls.ratingRangeControl}
					advancedSections={controls.advancedSections}
					isYearActive={isYearActive}
				/>
				<LibraryMobileChips props={props} isYearActive={isYearActive} />
				<LibraryMobileSheet
					props={props}
					resultsLabel={resultsLabel}
					genreControl={controls.genreControl}
					yearControl={controls.yearControl}
					ratingRangeControl={controls.ratingRangeControl}
					advancedSections={controls.advancedSections}
				/>
				<LibraryChipRow chips={chips} resultsLabel={resultsLabel} onReset={props.onReset} />
			</PageToolbar>
		</Sheet>
	);
}
