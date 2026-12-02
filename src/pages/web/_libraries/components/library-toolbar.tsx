import type { FacetResults, MetadataGroupBy, MetadataResolutionFilter } from "@reelvault/sdk";
import { cn } from "cn";
import { ArrowDownNarrowWide, ArrowUpDown, ArrowUpNarrowWide, ChevronDown, LayoutGrid, List, SlidersHorizontal, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { facetBuckets, facetOptions } from "@/client/hooks/use-metadata-facets";
import { useRatingScale } from "@/client/hooks/use-rating-scale";
import { PageToolbar } from "@/components/page-toolbar";
import { SearchInput } from "@/components/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useOverlayHistory } from "@/hooks/use-overlay-history";
import { m } from "@/paraglide/messages";
import { parseResolutionFilter } from "@/utils/catalog-filters";
import { LIBRARY_CARD_SIZES, type LibraryCardSize, type LibraryViewMode } from "@/utils/library-view-preferences";
import { countAdvancedFilters } from "./library-advanced-filters";
import {
	decadeLabel,
	FacetOptionControl,
	GenreFilterControl,
	LetterFilterControl,
	languageLabel,
	RangeFilterControl,
	RatingFilterControl,
	ratingFilterLabel,
	resolutionLabel,
	WatchedFilterControl,
	watchedLabel,
} from "./library-filter-controls";
import { isDefaultRatingRange, type LibraryRatingRange } from "./library-rating";
import {
	isOneOf,
	LIBRARY_GROUP_BY_VALUES,
	LIBRARY_SORT_BY_VALUES,
	type LibraryRatingFilter,
	type LibrarySortBy,
	type LibrarySortOrder,
	type LibraryWatchedFilter,
} from "./use-library-logic";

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

interface ActiveChip {
	key: string;
	label: string;
	onRemove: () => void;
}

const SORT_LABELS: Record<LibrarySortBy, () => string> = {
	title: () => m.admin_analytics_title_column(),
	sortTitle: () => m.web_title_custom_order(),
	releaseDate: () => m.common_release_year(),
	popularity: () => m.admin_metadata_popularity(),
	recentlyAdded: () => m.admin_media_sort_recently_added(),
	updatedAt: () => m.admin_media_sort_recently_updated(),
};

function sortLabel(value: LibrarySortBy): string {
	return SORT_LABELS[value]();
}

const CARD_SIZE_LABELS: Record<LibraryCardSize, () => string> = {
	compact: () => m.settings_library_card_compact(),
	normal: () => m.settings_library_card_normal(),
	large: () => m.settings_library_card_large(),
};

/** Local layout choice — it never changes the server query or its paging. */
function ViewControls({
	view,
	cardSize,
	setView,
	setCardSize,
}: Pick<LibraryToolbarProps, "view" | "cardSize" | "setView" | "setCardSize">) {
	return (
		<div className="flex items-center gap-1">
			<ToggleGroup
				variant="chip"
				size="sm"
				value={[view]}
				aria-label={m.settings_library_view_title()}
				onValueChange={(next) => {
					if (next[0] === "grid" || next[0] === "list") setView(next[0]);
				}}
			>
				<ToggleGroupItem value="grid" aria-label={m.settings_library_view_grid()}>
					<LayoutGrid className="size-4" aria-hidden="true" />
				</ToggleGroupItem>
				<ToggleGroupItem value="list" aria-label={m.settings_library_view_list()}>
					<List className="size-4" aria-hidden="true" />
				</ToggleGroupItem>
			</ToggleGroup>
			{view === "grid" && (
				<Select
					value={cardSize}
					onValueChange={(value) => {
						const picked = LIBRARY_CARD_SIZES.find((size) => size === value);
						if (picked) setCardSize(picked);
					}}
				>
					<SelectTrigger aria-label={m.settings_library_card_size()} className="min-h-10 min-w-32">
						<SelectValue>{CARD_SIZE_LABELS[cardSize]()}</SelectValue>
					</SelectTrigger>
					<SelectContent>
						{LIBRARY_CARD_SIZES.map((size) => (
							<SelectItem key={size} value={size}>
								{CARD_SIZE_LABELS[size]()}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			)}
		</div>
	);
}

/** A toolbar chip on small screens: opens the shared filter sheet and shows its own active count. */
function FacetChipTrigger({ label, count, icon }: { label: string; count: number; icon?: ReactNode }) {
	return (
		<SheetTrigger render={<Button variant="outline" className={cn("min-h-10 shrink-0", count > 0 && "border-primary text-foreground")} />}>
			{icon}
			{label}
			{count > 0 && <Badge size="count">{count}</Badge>}
		</SheetTrigger>
	);
}

/** One toolbar facet: a pill trigger with an active-count badge and its own popover. */
function FilterPopover({ label, count, wide, children }: { label: string; count: number; wide?: boolean; children: ReactNode }) {
	return (
		<Popover>
			<PopoverTrigger render={<Button variant="outline" className={count > 0 ? "border-primary text-foreground min-h-10" : "min-h-10"} />}>
				{label}
				{count > 0 && <Badge size="count">{count}</Badge>}
				<ChevronDown data-icon="inline-end" aria-hidden="true" />
			</PopoverTrigger>
			<PopoverContent align="start" className={wide ? "w-80 p-4" : "w-72 p-4"}>
				{children}
			</PopoverContent>
		</Popover>
	);
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-3">
			<h3 className="text-muted-foreground text-sm font-semibold">{title}</h3>
			{children}
		</section>
	);
}

const GROUP_LABELS: Record<MetadataGroupBy, () => string> = {
	none: () => m.web_library_group_none(),
	decade: () => m.web_library_group_decade(),
	genre: () => m.web_library_group_genre(),
};

function groupLabel(value: MetadataGroupBy): string {
	return GROUP_LABELS[value]();
}

/** Ordering modifiers — the server applies them before paging and sends whole-result group counts. */
function GroupingControls({
	groupBy,
	setGroupBy,
	foldersFirst,
	setFoldersFirst,
	unwatchedFirst,
	setUnwatchedFirst,
}: Pick<LibraryToolbarProps, "groupBy" | "setGroupBy" | "foldersFirst" | "setFoldersFirst" | "unwatchedFirst" | "setUnwatchedFirst">) {
	return (
		<div className="flex flex-col gap-3">
			<Select
				value={groupBy}
				onValueChange={(value) => {
					if (isOneOf(LIBRARY_GROUP_BY_VALUES, value)) setGroupBy(value);
				}}
			>
				<SelectTrigger aria-label={m.web_library_group_by()} className="min-h-10 min-w-40">
					<SelectValue>{groupLabel(groupBy)}</SelectValue>
				</SelectTrigger>
				<SelectContent>
					{LIBRARY_GROUP_BY_VALUES.map((value) => (
						<SelectItem key={value} value={value}>
							{groupLabel(value)}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<span className="flex items-center justify-between gap-3 text-sm">
				{m.web_library_folders_first()}
				<Switch checked={foldersFirst} onCheckedChange={setFoldersFirst} aria-label={m.web_library_folders_first()} />
			</span>
			<span className="flex items-center justify-between gap-3 text-sm">
				{m.web_library_unwatched_first()}
				<Switch checked={unwatchedFirst} onCheckedChange={setUnwatchedFirst} aria-label={m.web_library_unwatched_first()} />
			</span>
		</div>
	);
}

/** The advanced controls, shared verbatim by the desktop popover and the mobile sheet. */
function AdvancedFilterSections({
	decadeControl,
	resolutionControl,
	audioLanguageControl,
	subtitleLanguageControl,
	durationControl,
	watchedControl,
	ratingControl,
	letterControl,
	groupingControl,
	newIn7Days,
	setNewIn7Days,
}: {
	decadeControl: ReactNode;
	resolutionControl: ReactNode;
	audioLanguageControl: ReactNode;
	subtitleLanguageControl: ReactNode;
	durationControl: ReactNode;
	watchedControl: ReactNode;
	ratingControl: ReactNode;
	letterControl: ReactNode;
	groupingControl: ReactNode;
	newIn7Days: boolean;
	setNewIn7Days: (value: boolean) => void;
}) {
	return (
		<div className="flex flex-col gap-6">
			<FilterSection title={m.web_filter_group_recent()}>
				<span className="flex items-center justify-between gap-3 text-sm">
					{m.web_filter_new_in_7_days()}
					<Switch checked={newIn7Days} onCheckedChange={setNewIn7Days} aria-label={m.web_filter_new_in_7_days()} />
				</span>
			</FilterSection>
			<FilterSection title={m.web_filter_group_video()}>
				{decadeControl}
				{resolutionControl}
				{audioLanguageControl}
				{subtitleLanguageControl}
				{durationControl}
			</FilterSection>
			<FilterSection title={m.web_filter_group_viewing()}>
				{watchedControl}
				{ratingControl}
				{letterControl}
			</FilterSection>
			<FilterSection title={m.web_filter_group_organisation()}>{groupingControl}</FilterSection>
		</div>
	);
}

function SortControls({
	sortBy,
	setSortBy,
	sortOrder,
	setSortOrder,
}: Pick<LibraryToolbarProps, "sortBy" | "setSortBy" | "sortOrder" | "setSortOrder">) {
	const isAsc = sortOrder === "asc";

	return (
		<div className="flex items-center gap-1">
			<Select
				value={sortBy}
				onValueChange={(value) => {
					if (isOneOf(LIBRARY_SORT_BY_VALUES, value)) setSortBy(value);
				}}
			>
				<SelectTrigger aria-label={m.web_library_sorting_label()} className="min-h-10 min-w-40">
					<SelectValue>{sortLabel(sortBy)}</SelectValue>
				</SelectTrigger>
				<SelectContent>
					<SelectGroup>
						{LIBRARY_SORT_BY_VALUES.map((value) => (
							<SelectItem key={value} value={value}>
								{sortLabel(value)}
							</SelectItem>
						))}
					</SelectGroup>
				</SelectContent>
			</Select>
			<Button
				variant="outline"
				size="icon-lg"
				onClick={() => setSortOrder(isAsc ? "desc" : "asc")}
				aria-label={`${m.web_sort_order_label()}: ${isAsc ? m.web_ascending() : m.web_descending()}`}
			>
				{isAsc ? <ArrowUpNarrowWide aria-hidden="true" /> : <ArrowDownNarrowWide aria-hidden="true" />}
			</Button>
		</div>
	);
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

	const { yearRange, durationBounds, range, durationRange } = props;
	const isYearActive = range[0] !== yearRange.min || range[1] !== yearRange.max;
	const isDurationActive = durationRange[0] !== durationBounds.min || durationRange[1] !== durationBounds.max;
	const genreNames = new Map(props.genres.map((genre) => [genre.id, genre.name]));
	const genreCounts = facetBuckets(props.facetCounts, "genre");
	const watchedCounts = facetBuckets(props.facetCounts, "watched");
	const ratingCounts = facetBuckets(props.facetCounts, "rating");
	const decadeOptions = facetOptions(props.facetCounts, "decade");
	const resolutionOptions = facetOptions(props.facetCounts, "resolution");
	const audioLanguageOptions = facetOptions(props.facetCounts, "audioLanguage");
	const subtitleLanguageOptions = facetOptions(props.facetCounts, "subtitleLanguage");
	const yearCount = props.facetCounts?.year
		? Object.values(props.facetCounts.year).reduce((total, bucket) => {
				const year = Number(bucket.value);

				return year >= range[0] && year <= range[1] ? total + bucket.count : total;
			}, 0)
		: undefined;

	const chips: ActiveChip[] = [];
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

	const genreControl = (
		<GenreFilterControl genres={props.genres} selected={props.selectedGenres} onChange={props.setSelectedGenres} counts={genreCounts} />
	);
	const yearControl = (
		<RangeFilterControl
			id="library-year-range"
			value={range}
			onChange={props.setRange}
			bounds={yearRange}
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
			label={([min, max]) =>
				min === props.ratingRangeBounds.min && max === props.ratingRangeBounds.max
					? m.web_filter_rating_any()
					: m.web_filter_rating_range({ min, max })
			}
		/>
	);
	const durationControl = (
		<RangeFilterControl
			id="library-duration-range"
			value={durationRange}
			onChange={props.setDurationRange}
			bounds={durationBounds}
			step={5}
			label={([min, max]) => m.web_filter_duration_range({ min, max })}
		/>
	);
	const watchedControl = <WatchedFilterControl value={props.watchedStatus} onChange={props.setWatchedStatus} counts={watchedCounts} />;
	const ratingControl = (
		<RatingFilterControl value={props.userRating} onChange={props.setUserRating} counts={ratingCounts} scale={ratingScale} />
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
			options={decadeOptions}
			selected={props.decade}
			onChange={props.setDecade}
			ariaLabel={m.web_filter_decade()}
			labelFor={(option) => decadeLabel(option.value)}
		/>
	);
	const resolutionControl = (
		<FacetOptionControl
			options={resolutionOptions}
			selected={props.resolution}
			onChange={(value) => props.setResolution(parseResolutionFilter(value))}
			ariaLabel={m.web_filter_resolution()}
			labelFor={(option) => resolutionLabel(option.value)}
		/>
	);
	const audioLanguageControl = (
		<FacetOptionControl
			options={audioLanguageOptions}
			selected={props.audioLanguage}
			onChange={props.setAudioLanguage}
			ariaLabel={m.web_filter_audio_language()}
			labelFor={(option) => languageLabel(option.value)}
		/>
	);
	const subtitleLanguageControl = (
		<FacetOptionControl
			options={subtitleLanguageOptions}
			selected={props.subtitleLanguage}
			onChange={props.setSubtitleLanguage}
			ariaLabel={m.web_filter_subtitle_language()}
			labelFor={(option) => languageLabel(option.value)}
		/>
	);
	const resultsLabel = m.common_items_count({ count: props.totalItems });
	const advancedCount = countAdvancedFilters(props);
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

	return (
		<Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
			<PageToolbar>
				<div className="flex flex-wrap items-center gap-2">
					<div className="w-full lg:w-80 [&_input]:h-10">
						<SearchInput
							value={props.searchTerm}
							onChange={props.setSearchTerm}
							placeholder={m.web_search_in_library({ name: props.libraryName })}
							ariaLabel={m.web_library_quick_search()}
						/>
					</div>

					<div className="hidden flex-wrap items-center gap-2 lg:flex">
						<FilterPopover label={m.web_filter_genre()} count={props.selectedGenres.length} wide>
							{genreControl}
						</FilterPopover>
						<FilterPopover label={m.web_filter_year()} count={isYearActive ? 1 : 0}>
							{yearControl}
						</FilterPopover>
						<FilterPopover label={m.web_filter_rating()} count={isDefaultRatingRange(props.ratingRange) ? 0 : 1}>
							{ratingRangeControl}
						</FilterPopover>
						<Popover>
							<PopoverTrigger
								render={<Button variant="outline" className={advancedCount > 0 ? "border-primary text-foreground min-h-10" : "min-h-10"} />}
							>
								<SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
								{m.web_more_filters()}
								{advancedCount > 0 && <Badge size="count">{advancedCount}</Badge>}
								<ChevronDown data-icon="inline-end" aria-hidden="true" />
							</PopoverTrigger>
							<PopoverContent align="start" className="max-h-[70svh] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto">
								{advancedSections}
							</PopoverContent>
						</Popover>
					</div>

					<div className="hidden items-center gap-2 lg:ml-auto lg:flex">
						<SortControls sortBy={props.sortBy} setSortBy={props.setSortBy} sortOrder={props.sortOrder} setSortOrder={props.setSortOrder} />
						<ViewControls view={props.view} cardSize={props.cardSize} setView={props.setView} setCardSize={props.setCardSize} />
					</div>
				</div>

				{/* Below lg every facet is a visible chip in one row; each chip opens the same sheet, so no filter is hidden. */}
				<div className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 lg:hidden [&::-webkit-scrollbar]:hidden">
					<FacetChipTrigger label={sortLabel(props.sortBy)} count={0} icon={<ArrowUpDown data-icon="inline-start" aria-hidden="true" />} />
					<FacetChipTrigger label={m.web_filter_genre()} count={props.selectedGenres.length} />
					<FacetChipTrigger label={m.web_filter_year()} count={isYearActive ? 1 : 0} />
					<FacetChipTrigger label={m.web_filter_rating()} count={isDefaultRatingRange(props.ratingRange) ? 0 : 1} />
					<FacetChipTrigger
						label={m.web_more_filters()}
						count={advancedCount}
						icon={<SlidersHorizontal data-icon="inline-start" aria-hidden="true" />}
					/>
				</div>

				<SheetContent side="bottom" className="max-h-[85svh] lg:hidden">
					<SheetHeader>
						<SheetTitle>{m.web_filters_heading()}</SheetTitle>
						<SheetDescription>{resultsLabel}</SheetDescription>
					</SheetHeader>
					<div className="flex flex-col gap-6 overflow-y-auto px-4 pb-2">
						<FilterSection title={m.web_library_sorting_label()}>
							<SortControls
								sortBy={props.sortBy}
								setSortBy={props.setSortBy}
								sortOrder={props.sortOrder}
								setSortOrder={props.setSortOrder}
							/>
						</FilterSection>
						<FilterSection title={m.settings_library_view_title()}>
							<ViewControls view={props.view} cardSize={props.cardSize} setView={props.setView} setCardSize={props.setCardSize} />
						</FilterSection>
						<FilterSection title={m.web_filter_genre()}>{genreControl}</FilterSection>
						<FilterSection title={m.web_filter_year()}>{yearControl}</FilterSection>
						<FilterSection title={m.web_filter_rating()}>{ratingRangeControl}</FilterSection>
						{advancedSections}
					</div>
					<div className="border-border mt-auto flex gap-2 border-t p-4">
						<Button variant="ghost" className="min-h-11" onClick={props.onReset}>
							{m.web_filters_clear_all()}
						</Button>
						<SheetClose render={<Button className="min-h-11 flex-1" />}>{m.web_filters_show_results()}</SheetClose>
					</div>
				</SheetContent>

				<div className="flex flex-wrap items-center gap-2">
					{chips.map((chip) => (
						<Badge key={chip.key} variant="primary" size="lg">
							{chip.label}
							<Button
								variant="ghost"
								size="icon-xs"
								shape="pill"
								data-icon="inline-end"
								onClick={chip.onRemove}
								aria-label={m.web_filter_remove_aria({ label: chip.label })}
							>
								<X aria-hidden="true" />
							</Button>
						</Badge>
					))}
					{chips.length > 1 && (
						<Button variant="ghost" size="sm" onClick={props.onReset}>
							{m.web_filters_clear_all()}
						</Button>
					)}
					<p className="text-muted-foreground ml-auto text-sm tabular-nums" aria-live="polite">
						{resultsLabel}
					</p>
				</div>
			</PageToolbar>
		</Sheet>
	);
}
