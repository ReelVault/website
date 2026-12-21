import { cn } from "cn";
import { ArrowDownNarrowWide, ArrowUpNarrowWide, ChevronDown, LayoutGrid, List } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { m } from "@/paraglide/messages";
import { LIBRARY_CARD_SIZES, type LibraryCardSize } from "@/utils/library-view-preferences";

import { groupLabel, sortLabel } from "./library-toolbar-labels";
import type { LibraryToolbarProps } from "./library-toolbar-types";
import { isOneOf, LIBRARY_GROUP_BY_VALUES, LIBRARY_SORT_BY_VALUES } from "./use-library-logic";

const CARD_SIZE_LABELS: Record<LibraryCardSize, () => string> = {
	compact: () => m.settings_library_card_compact(),
	normal: () => m.settings_library_card_normal(),
	large: () => m.settings_library_card_large(),
};

/** Local layout choice — it never changes the server query or its paging. */
export function ViewControls({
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
export function FacetChipTrigger({ label, count, icon }: { label: string; count: number; icon?: ReactNode }) {
	return (
		<SheetTrigger render={<Button variant="outline" className={cn("min-h-10 shrink-0", count > 0 && "border-primary text-foreground")} />}>
			{icon}
			{label}
			{count > 0 && <Badge size="count">{count}</Badge>}
		</SheetTrigger>
	);
}

/** One toolbar facet: a pill trigger with an active-count badge and its own popover. */
export function FilterPopover({ label, count, wide, children }: { label: string; count: number; wide?: boolean; children: ReactNode }) {
	return (
		<Popover>
			<PopoverTrigger render={<Button variant="outline" className={count > 0 ? "border-primary text-foreground min-h-10" : "min-h-10"} />}>
				{label}
				{count > 0 && <Badge size="count">{count}</Badge>}
				<ChevronDown data-icon="inline-end" aria-hidden="true" />
			</PopoverTrigger>
			<PopoverContent align="start" className={wide ? "w-[min(20rem,calc(100vw-2rem))] p-4" : "w-[min(18rem,calc(100vw-2rem))] p-4"}>
				{children}
			</PopoverContent>
		</Popover>
	);
}

export function FilterSection({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-3">
			<h3 className="text-muted-foreground text-sm font-semibold">{title}</h3>
			{children}
		</section>
	);
}

/** Ordering modifiers — the server applies them before paging and sends whole-result group counts. */
export function GroupingControls({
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
export function AdvancedFilterSections({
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

export function SortControls({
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
