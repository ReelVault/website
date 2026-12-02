import { AppErrorState } from "@/components/app-states";
import { PageHeader } from "@/components/page-header";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { WatchlistPageSkeleton } from "./components/watchlist-page-skeleton";
import { WatchlistGrid } from "./sections/watchlist-grid";
import { WatchlistHero } from "./sections/watchlist-hero";
import { WatchlistSidebar } from "./sections/watchlist-sidebar";
import { useWatchlistPage } from "./use-watchlist-page";

export default function WatchlistPage() {
	usePageTitle(m.components_navbar_watchlist_link());
	const { metadata, counts, filters, actions, isLoading, error, refetch } = useWatchlistPage();

	if (isLoading) return <WatchlistPageSkeleton />;

	if (error) {
		return (
			<div className="cinema-page">
				<div className="cinema-canvas">
					<AppErrorState
						title={m.web_watchlist_fetch_failed()}
						description={m.web_check_connection()}
						error={error}
						onRetry={() => detach(refetch())}
					/>
				</div>
			</div>
		);
	}

	const featuredItem = metadata[0];
	const stats = { total: filters.total, movies: counts.movies, series: counts.series };

	return (
		<div className="cinema-page">
			{featuredItem ? (
				<WatchlistHero featuredItem={featuredItem} />
			) : (
				<PageHeader kicker={m.web_watchlist_hero_kicker()} title={m.components_navbar_watchlist_link()} />
			)}

			<div className="cinema-canvas">
				<div className="flex flex-col gap-10 lg:flex-row">
					<WatchlistGrid
						metadata={metadata}
						total={filters.total}
						page={filters.page}
						totalPages={filters.totalPages}
						filter={filters.type}
						search={filters.q}
						sort={filters.sort}
						isLoading={isLoading}
						onSearchChange={actions.setQuery}
						onFilterChange={actions.setType}
						onSortChange={actions.setSort}
						onPageChange={actions.setPage}
					/>
					<WatchlistSidebar stats={stats} suggestedItem={featuredItem} totalCount={filters.total} />
				</div>
			</div>
		</div>
	);
}
