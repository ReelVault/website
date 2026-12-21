import type { MetadataState } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import type { useMetadataCollection } from "@/client/hooks/use-metadata-queries";
import { useWatchStatus } from "@/client/hooks/use-watch-status";
import { MetadataCard } from "@/components/cards/metadata-card";
import { RatingBadge } from "@/components/rating-badge";
import { SpoilerText } from "@/components/spoiler-text";
import { Separator } from "@/components/ui/separator";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { isTitleWatched } from "@/utils/spoiler-free";

export type CollectionMetadataItem = NonNullable<ReturnType<typeof useMetadataCollection>["data"]>["data"][number];

interface CollectionFeaturedItemProps {
	movie: CollectionMetadataItem;
}

/** The first title of the collection: a large card with its overview, so the page opens on one clear choice. */
export function CollectionFeaturedItem({ movie }: CollectionFeaturedItemProps) {
	// The collection feed requests `include=state`, so the row carries the profile state the hook seeds from.
	const movieWithState: CollectionMetadataItem & { state?: MetadataState | undefined } = movie;
	const watchStatus = useWatchStatus(movie.id, movieWithState.state);
	const watched = isTitleWatched({ status: watchStatus.status });

	return (
		<article className="cinema-surface grid gap-8 p-6 sm:p-8 lg:grid-cols-[18rem_1fr] lg:items-center lg:gap-14 2xl:p-10">
			<div className="mx-auto w-56 sm:w-64 lg:mx-0 lg:w-full">
				<MetadataCard metadata={movie} fluid />
			</div>
			<div className="min-w-0">
				<p className="cinema-kicker">{m.web_collection_start_here()}</p>
				<h3 className="font-heading mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl 2xl:text-5xl">{movie.title}</h3>
				<div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-3 text-sm">
					<span>{movie.type === "movie" ? m.common_movie_word() : m.common_series_word()}</span>
					<Separator orientation="vertical" className="h-4" />
					<span>{getYearFromDate(movie.releaseDate) || m.web_year_unknown()}</span>
					{(movie.rating?.avgScore ?? 0) > 0 && <RatingBadge score={movie.rating?.avgScore ?? 0} />}
				</div>
				<SpoilerText
					key={movie.id}
					text={movie.overview}
					watched={watched}
					fallback={m.web_description_unavailable()}
					className="text-muted-foreground mt-6 max-w-3xl text-lg leading-relaxed 2xl:text-xl"
				/>
				<Link
					to="/details/$id"
					params={{ id: movie.id }}
					preloadDelay={250}
					className="text-primary hover:text-primary/80 mt-8 inline-flex items-center gap-2 font-semibold transition-colors"
				>
					{m.plugins_bug_reports_view_details()} <ChevronRight className="size-4" aria-hidden="true" />
				</Link>
			</div>
		</article>
	);
}
