import { Link } from "@tanstack/react-router";
import { ViewTransition } from "react";

import type { WatchlistItem } from "@/client/hooks/use-watchlist";
import { AppEmptyState } from "@/components/app-states";
import { MetadataCard } from "@/components/cards/metadata-card";
import { MetadataCardActionsProvider } from "@/components/cards/metadata-card-actions-provider";
import { LazyRender } from "@/components/lazy-render";
import { SearchInput } from "@/components/search-input";
import { SimplePagination } from "@/components/simple-pagination";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { m } from "@/paraglide/messages";
import { isWatchlistSort, type WatchlistSort } from "@/types/search-params";
import { runTransition } from "@/utils/view-transitions";

import type { WatchlistTypeFilter } from "../use-watchlist-page";

function emptyTitleFor(filterValue: WatchlistTypeFilter): string {
	if (filterValue === "all") return m.web_watchlist_empty();

	if (filterValue === "movie") return m.web_no_movies_on_watchlist();

	return m.web_no_series_on_watchlist();
}

function emptyDescriptionFor(filterValue: WatchlistTypeFilter, search: string): string {
	if (search) return m.web_watchlist_no_matches_description();
	if (filterValue === "movie") return m.web_watchlist_no_movies_description();
	if (filterValue === "tv_show") return m.web_watchlist_no_series_description();

	return m.web_add_catalog_titles_hint();
}

export function WatchlistGrid({
	metadata,
	total,
	page,
	totalPages,
	filter,
	search,
	sort,
	isLoading,
	onSearchChange,
	onFilterChange,
	onSortChange,
	onPageChange,
}: {
	metadata: WatchlistItem[];
	total: number;
	page: number;
	totalPages: number;
	filter: WatchlistTypeFilter;
	search: string;
	sort: WatchlistSort;
	isLoading: boolean;
	onSearchChange: (value: string) => void;
	onFilterChange: (value: WatchlistTypeFilter) => void;
	onSortChange: (value: WatchlistSort) => void;
	onPageChange: (page: number) => void;
}) {
	return (
		<main id="main-content" tabIndex={-1} className="flex min-w-0 flex-1 flex-col gap-10">
			<div className="cinema-surface flex flex-col gap-3 p-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
				<Tabs
					value={filter}
					onValueChange={(value: string) => {
						if (value === "all" || value === "movie" || value === "tv_show") runTransition("tab", () => onFilterChange(value));
					}}
				>
					<TabsList aria-label={m.web_filter_watchlist()}>
						<TabsTrigger value="all">{m.common_all()}</TabsTrigger>
						<TabsTrigger value="movie">{m.web_watchlist_stats_movies()}</TabsTrigger>
						<TabsTrigger value="tv_show">{m.web_watchlist_stats_series()}</TabsTrigger>
					</TabsList>
				</Tabs>
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
					<div className="sm:w-56">
						<SearchInput
							value={search}
							onChange={onSearchChange}
							placeholder={m.web_watchlist_search_placeholder()}
							ariaLabel={m.web_watchlist_search_placeholder()}
						/>
					</div>
					<Select
						value={sort}
						onValueChange={(value) => {
							if (isWatchlistSort(value)) onSortChange(value);
						}}
					>
						<SelectTrigger aria-label={m.web_watchlist_sort_label()} className="w-full sm:w-44">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="added">{m.web_watchlist_sort_added()}</SelectItem>
							<SelectItem value="updated">{m.web_watchlist_sort_updated()}</SelectItem>
							<SelectItem value="title">{m.web_watchlist_sort_title()}</SelectItem>
							<SelectItem value="year">{m.web_watchlist_sort_year()}</SelectItem>
							<SelectItem value="releaseDate">{m.web_watchlist_sort_release_date()}</SelectItem>
						</SelectContent>
					</Select>
					<p className="text-muted-foreground hidden px-4 text-sm sm:block">{m.common_items_count({ count: total })}</p>
				</div>
			</div>

			{/* Grid — animated only when the type changes. The 320px sidebar sits beside it from lg up, so the columns are capped to keep posters at the usual size. */}
			<ViewTransition update={{ default: "none", tab: "auto" }}>
				{metadata.length === 0 ? (
					<AppEmptyState
						title={search ? m.web_watchlist_no_matches() : emptyTitleFor(filter)}
						description={emptyDescriptionFor(filter, search)}
						action={
							<Button nativeButton={false} render={<Link to="/movies" />}>
								{m.components_navbar_search_catalog()}
							</Button>
						}
					/>
				) : (
					<MetadataCardActionsProvider>
						<div className="poster-shelf lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
							{metadata.map((item) => (
								<LazyRender key={item.id} minHeight={320} rootMargin="350px 0px" className="flex min-w-0 justify-center">
									{() => <MetadataCard metadata={item} fluid />}
								</LazyRender>
							))}
						</div>
					</MetadataCardActionsProvider>
				)}
			</ViewTransition>

			<SimplePagination currentPage={page} totalPages={totalPages} isLoading={isLoading} onPageChange={onPageChange} />
		</main>
	);
}
