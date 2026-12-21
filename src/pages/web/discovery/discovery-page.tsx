import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { useDiscoveryShelf } from "@/client/hooks/use-discovery";
import { AppErrorState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { Button } from "@/components/ui/button";
import { useInView } from "@/hooks/use-in-view";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { openRandomPick } from "@/utils/random-pick-bridge";

import { DiscoverRow } from "./components/discover-row";
import { DiscoveryEmpty } from "./components/discovery-empty";
import { Top10Row } from "./components/top10-row";
import { DiscoveryHero } from "./sections/discovery-hero";
import { recommendationReasonById, recommendationReasonMap } from "./utils/recommendation-reason";

export default function DiscoveryPage() {
	usePageTitle(m.navbar_discovery());
	// What the first screen shows loads first, each shelf from its own resource. The shelves below the fold
	// start only once the first screen has answered **and** their row is about to scroll into view, so a
	// reader who never reaches them never pays their requests (shelf order in the page is unchanged).
	const recommendations = useDiscoveryShelf("recommendations");
	const movies = useDiscoveryShelf("recommendedMovies");
	const shows = useDiscoveryShelf("recommendedShows");
	const firstScreen = [recommendations, movies, shows];
	const firstScreenSettled = firstScreen.every((query) => !query.isPending);
	const { ref: trendingRef, inView: trendingInView } = useInView({ triggerOnce: true, rootMargin: "600px 0px" });
	const { ref: newMoviesRef, inView: newMoviesInView } = useInView({ triggerOnce: true, rootMargin: "600px 0px" });
	const { ref: newShowsRef, inView: newShowsInView } = useInView({ triggerOnce: true, rootMargin: "600px 0px" });
	const trending = useDiscoveryShelf("trending", { enabled: firstScreenSettled && trendingInView });
	const newMovies = useDiscoveryShelf("recentlyAddedMovies", { enabled: firstScreenSettled && newMoviesInView });
	const newShows = useDiscoveryShelf("recentlyAddedShows", { enabled: firstScreenSettled && newShowsInView });
	const shelves = [...firstScreen, trending, newMovies, newShows];

	const reasons = recommendationReasonMap(recommendations.data?.reasons);
	const reasonsById = recommendationReasonById(recommendations.data?.reasons);
	const allSettled = shelves.every((query) => !query.isPending);
	const failedWithoutData = shelves.some((query) => query.isError && query.data === undefined);
	const allEmpty = allSettled && !failedWithoutData && shelves.every((query) => (query.data?.items.length ?? 0) === 0);
	const firstScreenFailed = firstScreen.every((query) => query.isError && query.data === undefined);

	return (
		<div className="cinema-page">
			<DiscoveryHero />

			<main id="main-content" tabIndex={-1} className="cinema-canvas relative">
				<div className="mt-2 flex flex-wrap items-center gap-3">
					<Button type="button" variant="outline" onClick={() => openRandomPick({ unwatched: true })}>
						{m.web_random_button()}
					</Button>
				</div>

				{firstScreenFailed && (
					<AppErrorState
						className="mt-10 max-w-xl"
						title={m.web_suggestions_fetch_failed()}
						description={null}
						onRetry={() => {
							detach(Promise.all(firstScreen.map((query) => query.refetch())));
						}}
					/>
				)}

				{allEmpty && <DiscoveryEmpty />}

				{!(firstScreenFailed || allEmpty) && (
					<div className="flex flex-col gap-16 py-12 sm:gap-20">
						<LazyRender minHeight={350} rootMargin="400px 0px">
							{() => <Top10Row />}
						</LazyRender>
						<DiscoverRow
							title={m.web_movies_for_you()}
							description={m.web_based_on_activity()}
							items={movies.data?.items ?? []}
							isLoading={movies.isPending}
							captions={reasons}
							reasons={reasonsById}
						/>
						<DiscoverRow
							title={m.web_shows_for_you()}
							description={m.web_based_on_activity()}
							items={shows.data?.items ?? []}
							isLoading={shows.isPending}
							captions={reasons}
							reasons={reasonsById}
						/>
						<div ref={trendingRef}>
							<DiscoverRow
								title={m.web_trending_now()}
								description={m.web_most_reached_titles()}
								items={trending.data?.items ?? []}
								isLoading={trending.isPending}
							/>
						</div>
						<div ref={newMoviesRef}>
							<DiscoverRow
								title={m.web_newest_movies()}
								description={m.web_recently_added_desc()}
								items={newMovies.data?.items ?? []}
								isLoading={newMovies.isPending}
							/>
						</div>
						<div ref={newShowsRef}>
							<DiscoverRow
								title={m.web_discovery_newest_series()}
								description={m.web_new_series_ready()}
								items={newShows.data?.items ?? []}
								isLoading={newShows.isPending}
							/>
						</div>
					</div>
				)}

				<nav className="border-border/70 mt-4 flex flex-wrap gap-5 border-t pt-7 text-sm" aria-label={m.web_more_from_catalog()}>
					<Link
						to="/upcoming"
						preloadDelay={250}
						className="text-primary hover:text-primary/75 inline-flex min-h-10 items-center gap-2 font-semibold sm:min-h-0"
					>
						{m.web_upcoming_calendar_link()}
						<ArrowRight className="size-4" aria-hidden="true" />
					</Link>
					<Link
						to="/movies"
						preloadDelay={250}
						className="text-primary hover:text-primary/75 inline-flex min-h-10 items-center gap-2 font-semibold sm:min-h-0"
					>
						{m.web_whole_library()}
						<ArrowRight className="size-4" aria-hidden="true" />
					</Link>
					<Link
						to="/companies"
						preloadDelay={250}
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
