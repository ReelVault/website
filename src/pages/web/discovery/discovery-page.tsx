import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useDiscovery } from "@/client/hooks/use-discovery";
import { AppErrorState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { openRandomPick } from "@/utils/random-pick-bridge";
import { DiscoverRow } from "./components/discover-row";
import { DiscoveryEmpty } from "./components/discovery-empty";
import { DiscoveryLoading } from "./components/discovery-loading";
import { Top10Row } from "./components/top10-row";
import { DiscoveryHero } from "./sections/discovery-hero";
import { recommendationReasonById, recommendationReasonMap } from "./utils/recommendation-reason";

export default function DiscoveryPage() {
	usePageTitle(m.navbar_discovery());
	const { discoverQuery, discoverView, discoveryItems } = useDiscovery();
	const reasons = recommendationReasonMap(discoverView?.recommendationReasons);
	const reasonsById = recommendationReasonById(discoverView?.recommendationReasons);
	// Servers before 1.3.9 send only the combined list.
	const hasTypedRows = discoverView?.recommendedMovies !== undefined || discoverView?.recommendedShows !== undefined;

	return (
		<div className="cinema-page">
			<main className="cinema-shell relative">
				<DiscoveryHero />

				<div className="mt-2 flex flex-wrap items-center gap-3">
					<Button type="button" variant="outline" onClick={() => openRandomPick({ unwatched: true })}>
						{m.web_random_button()}
					</Button>
				</div>

				{discoverQuery.isLoading && <DiscoveryLoading />}

				{discoverQuery.isError && (
					<AppErrorState
						className="mt-10 max-w-xl"
						title={m.web_suggestions_fetch_failed()}
						description={null}
						onRetry={() => {
							detach(discoverQuery.refetch());
						}}
					/>
				)}

				{!(discoverQuery.isLoading || discoverQuery.isError) && discoveryItems.length === 0 && <DiscoveryEmpty />}

				{discoverView && (
					<div className="flex flex-col gap-16 py-12 sm:gap-20">
						<LazyRender minHeight={350} rootMargin="400px 0px">
							{() => <Top10Row />}
						</LazyRender>
						{hasTypedRows ? (
							<>
								<DiscoverRow
									title={m.web_movies_for_you()}
									description={m.web_based_on_activity()}
									items={discoverView.recommendedMovies}
									captions={reasons}
									reasons={reasonsById}
								/>
								<DiscoverRow
									title={m.web_shows_for_you()}
									description={m.web_based_on_activity()}
									items={discoverView.recommendedShows}
									captions={reasons}
									reasons={reasonsById}
								/>
							</>
						) : (
							<DiscoverRow
								title={m.web_for_you()}
								description={m.web_based_on_activity()}
								items={discoverView.recommendations}
								captions={reasons}
								reasons={reasonsById}
							/>
						)}
						<LazyRender minHeight={350} rootMargin="400px 0px">
							{() => <DiscoverRow title={m.web_trending_now()} description={m.web_most_reached_titles()} items={discoverView.trending} />}
						</LazyRender>
						<LazyRender minHeight={350} rootMargin="400px 0px">
							{() => (
								<DiscoverRow
									title={m.web_newest_movies()}
									description={m.web_recently_added_desc()}
									items={discoverView.recentlyAddedMovies}
								/>
							)}
						</LazyRender>
						<LazyRender minHeight={350} rootMargin="400px 0px">
							{() => (
								<DiscoverRow
									title={m.web_discovery_newest_series()}
									description={m.web_new_series_ready()}
									items={discoverView.recentlyAddedShows}
								/>
							)}
						</LazyRender>
					</div>
				)}

				<nav className="border-border/70 mt-4 flex flex-wrap gap-5 border-t pt-7 text-sm" aria-label={m.web_more_from_catalog()}>
					<Link
						to="/upcoming"
						className="text-primary hover:text-primary/75 inline-flex min-h-10 items-center gap-2 font-semibold sm:min-h-0"
					>
						{m.web_upcoming_calendar_link()}
						<ArrowRight className="size-4" aria-hidden="true" />
					</Link>
					<Link
						to="/movies"
						className="text-primary hover:text-primary/75 inline-flex min-h-10 items-center gap-2 font-semibold sm:min-h-0"
					>
						{m.web_whole_library()}
						<ArrowRight className="size-4" aria-hidden="true" />
					</Link>
					<Link
						to="/companies"
						className="text-primary hover:text-primary/75 inline-flex min-h-10 items-center gap-2 font-semibold sm:min-h-0"
					>
						{m.web_browse_studios()}
						<ArrowRight className="size-4" aria-hidden="true" />
					</Link>
				</nav>
			</main>
		</div>
	);
}
