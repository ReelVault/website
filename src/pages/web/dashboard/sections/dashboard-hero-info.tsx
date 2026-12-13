import { Link } from "@tanstack/react-router";
import { Calendar, Clock, Info, Play } from "lucide-react";
import { usePlaybackSuggestion } from "@/client/hooks/use-me-playback";
import { useWatchStatus } from "@/client/hooks/use-watch-status";
import { useIsOnWatchlist } from "@/client/hooks/use-watchlist";
import type { DiscoverMetadata } from "@/client/utils/fields";
import { RatingBadge } from "@/components/rating-badge";
import { SimpleAnimation } from "@/components/simple-animation";
import { SpoilerText } from "@/components/spoiler-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WatchlistButton } from "@/components/watchlist-button";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { isTitleWatched } from "@/utils/spoiler-free";

export function DashboardHeroInfo({ metadata }: { metadata: DiscoverMetadata }) {
	const { data: streamData } = usePlaybackSuggestion(metadata.id);
	const suggestion = streamData?.suggestion;
	const watchStatus = useWatchStatus(metadata.id);
	const watched = isTitleWatched({ status: watchStatus.status });

	const { isOnWatchlist } = useIsOnWatchlist(metadata.id);

	return (
		<div className="relative flex h-full items-center">
			<SimpleAnimation
				trigger="mount"
				direction="scale"
				duration={500}
				className="flex max-w-4xl flex-col items-start gap-6 md:gap-8 2xl:max-w-5xl 2xl:gap-10"
			>
				<div className="flex flex-wrap items-center gap-3">
					<Badge size="lg" variant="glass">
						<Calendar className="text-muted-foreground size-3.5" data-icon="inline-start" aria-hidden="true" />
						<span className="text-foreground/90">{getYearFromDate(metadata.releaseDate)}</span>
					</Badge>

					<Badge size="lg" variant="glass">
						<Clock className="text-muted-foreground size-3.5" data-icon="inline-start" aria-hidden="true" />
						{metadata.type === "tv_show" ? m.common_series_word() : m.common_movie_word()}
					</Badge>

					{(metadata.rating?.avgScore ?? 0) > 0 && <RatingBadge score={metadata.rating?.avgScore ?? 0} size="lg" />}
				</div>

				<div className="max-w-3xl 2xl:max-w-4xl">
					<Link to="/details/$id" params={{ id: metadata.id }} className="group block">
						<h1 className="text-foreground group-hover:text-primary text-4xl font-black tracking-tight text-balance transition-colors duration-200 sm:text-5xl lg:text-6xl 2xl:text-7xl">
							{metadata.title}
						</h1>
					</Link>
				</div>

				<SpoilerText
					key={metadata.id}
					text={metadata.overview}
					watched={watched}
					className="text-muted-foreground line-clamp-3 max-w-2xl text-base leading-relaxed font-normal sm:text-lg 2xl:max-w-3xl 2xl:text-xl"
				/>

				<div className="flex flex-wrap items-center gap-4 pt-2">
					{suggestion && (
						<Button size="hero" nativeButton={false} render={<Link to="/player/$id" params={{ id: suggestion.mediaFileId }} />}>
							<Play className="size-4 fill-current" data-icon="inline-start" aria-hidden="true" />
							{(suggestion.type === "continue" || suggestion.type === "next_episode") && m.web_continue_watching()}
							{suggestion.type === "new" && m.web_watch_teraz()}
						</Button>
					)}

					<Button variant="outline" size="hero" nativeButton={false} render={<Link to="/details/$id" params={{ id: metadata.id }} />}>
						<Info className="size-4" data-icon="inline-start" aria-hidden="true" />
						{m.common_details()}
					</Button>

					<WatchlistButton metadataId={metadata.id} isOnWatchlist={isOnWatchlist} appearance="icon" />
				</div>

				{(metadata.collections?.length ?? 0) > 0 && (
					<div className="mt-2">
						<Button
							tone="muted"
							variant="ghost"
							nativeButton={false}
							render={<Link to="/collections/$id" params={{ id: metadata.collections?.[0]?.id ?? "#" }} />}
							size="sm"
						>
							{m.web_show_collections()}
						</Button>
					</div>
				)}
			</SimpleAnimation>
		</div>
	);
}
