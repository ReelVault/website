import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { useMetadataCollection } from "@/client/hooks/use-metadata-queries";
import { useWatchStatus } from "@/client/hooks/use-watch-status";
import { MetadataCard } from "@/components/cards/metadata-card";
import { LazyRender } from "@/components/lazy-render";
import { RatingBadge } from "@/components/rating-badge";
import { SimpleAnimation } from "@/components/simple-animation";
import { SpoilerText } from "@/components/spoiler-text";
import { Separator } from "@/components/ui/separator";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { isTitleWatched } from "@/utils/spoiler-free";

export type CollectionMetadataItem = NonNullable<ReturnType<typeof useMetadataCollection>["data"]>["data"][number];

interface CollectionTimelineItemProps {
	movie: CollectionMetadataItem;
	index: number;
}

export function CollectionTimelineItem({ movie, index }: CollectionTimelineItemProps) {
	const watchStatus = useWatchStatus(movie.id);
	const watched = isTitleWatched({ status: watchStatus.status });

	return (
		<LazyRender minHeight={320} rootMargin="350px 0px">
			{() => (
				<SimpleAnimation direction="up" delay={Math.min(index, 6) * 35}>
					<article className="border-border/70 grid gap-8 border-b pb-12 lg:grid-cols-[13rem_1fr] lg:gap-10">
						<div className="flex min-w-0 justify-center lg:justify-start">
							<MetadataCard metadata={movie} fluid />
						</div>
						<div className="min-w-0 lg:pt-3">
							<div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
								<span>{movie.type === "movie" ? m.common_movie_word() : m.common_series_word()}</span>
								<Separator orientation="vertical" className="h-4" />
								<span>{getYearFromDate(movie.releaseDate) || m.web_year_unknown()}</span>
								{movie.rating.avgScore > 0 && <RatingBadge score={movie.rating.avgScore} />}
							</div>
							<h3 className="font-heading mt-4 text-2xl font-bold tracking-tight text-balance">{movie.title}</h3>
							<SpoilerText
								key={movie.id}
								text={movie.overview}
								watched={watched}
								fallback={m.web_description_unavailable()}
								className="text-muted-foreground mt-4 max-w-2xl leading-relaxed"
							/>
							<Link
								to="/details/$id"
								params={{ id: movie.id }}
								className="text-primary hover:text-primary/80 focus-visible:ring-primary mt-6 inline-flex items-center gap-2 font-semibold transition-colors focus-visible:ring-2"
							>
								{m.plugins_bug_reports_view_details()} <ChevronRight className="size-4" aria-hidden="true" />
							</Link>
						</div>
					</article>
				</SimpleAnimation>
			)}
		</LazyRender>
	);
}
