import { ArrowUpDown, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import type { ReactNode } from "react";

import { SearchInput } from "@/components/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { m } from "@/paraglide/messages";

import { countAdvancedFilters } from "./library-advanced-filters";
import { isDefaultRatingRange } from "./library-rating";
import { FacetChipTrigger, FilterPopover, FilterSection, SortControls, ViewControls } from "./library-toolbar-controls";
import { sortLabel } from "./library-toolbar-labels";
import type { ActiveChip, LibraryToolbarProps } from "./library-toolbar-types";

export function LibraryDesktopBar({
	props,
	genreControl,
	yearControl,
	ratingRangeControl,
	advancedSections,
	isYearActive,
}: {
	props: LibraryToolbarProps;
	genreControl: ReactNode;
	yearControl: ReactNode;
	ratingRangeControl: ReactNode;
	advancedSections: ReactNode;
	isYearActive: boolean;
}) {
	const advancedCount = countAdvancedFilters(props);

	return (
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
	);
}

/** Below lg every facet is a visible chip in one row; each chip opens the same sheet, so no filter is hidden. */
export function LibraryMobileChips({ props, isYearActive }: { props: LibraryToolbarProps; isYearActive: boolean }) {
	const advancedCount = countAdvancedFilters(props);

	return (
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
	);
}

export function LibraryMobileSheet({
	props,
	resultsLabel,
	genreControl,
	yearControl,
	ratingRangeControl,
	advancedSections,
}: {
	props: LibraryToolbarProps;
	resultsLabel: string;
	genreControl: ReactNode;
	yearControl: ReactNode;
	ratingRangeControl: ReactNode;
	advancedSections: ReactNode;
}) {
	return (
		<SheetContent side="bottom" className="max-h-[85svh] lg:hidden">
			<SheetHeader>
				<SheetTitle>{m.web_filters_heading()}</SheetTitle>
				<SheetDescription>{resultsLabel}</SheetDescription>
			</SheetHeader>
			<div className="flex flex-col gap-6 overflow-y-auto px-4 pb-2">
				<FilterSection title={m.web_library_sorting_label()}>
					<SortControls sortBy={props.sortBy} setSortBy={props.setSortBy} sortOrder={props.sortOrder} setSortOrder={props.setSortOrder} />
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
	);
}

export function LibraryChipRow({ chips, resultsLabel, onReset }: { chips: ActiveChip[]; resultsLabel: string; onReset: () => void }) {
	return (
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
				<Button variant="ghost" size="sm" onClick={onReset}>
					{m.web_filters_clear_all()}
				</Button>
			)}
			<p className="text-muted-foreground ml-auto text-sm tabular-nums" aria-live="polite">
				{resultsLabel}
			</p>
		</div>
	);
}
