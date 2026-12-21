import { Link } from "@tanstack/react-router";

import type { useWatchedHistory } from "@/client/hooks/use-watched-history";
import { ApiImage } from "@/components/ui/api-image";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { formatDate } from "@/utils/format-utils";

export type HistoryItem = ReturnType<typeof useWatchedHistory>["history"][number];

export function HistoryCard({ item }: { item: HistoryItem }) {
	const title = item.metadata.title;

	return (
		<Link
			to="/details/$id"
			params={{ id: item.metadata.id }}
			preloadDelay={250}
			className="group focus-visible:ring-ring relative block min-h-44 rounded-xl transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3"
		>
			<Card variant="interactive" padding="none" className="relative flex h-full min-h-44 overflow-hidden">
				<div className="absolute inset-0">
					<ApiImage
						fileId={item.backdrop?.id}
						cacheKey={item.backdrop?.updatedAt}
						alt={title}
						width={384}
						aspectRatio={16 / 9}
						sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
						zoom
						dim={55}
						className="object-cover"
					/>
					<div className="from-background via-background/50 absolute inset-0 bg-linear-to-t to-transparent" />
				</div>

				<div className="absolute inset-x-0 bottom-0 p-5">
					<h3 className="font-heading text-foreground truncate text-lg font-bold tracking-tight">{title}</h3>
					<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
						<span className="text-primary text-xs font-medium">{formatDate(item.watchedAt)}</span>
						{item.episode && (
							<span className="text-muted-foreground text-xs font-medium">
								{m.user_history_season_episode({ season: item.season?.seasonNumber ?? "?", episode: item.episode.episodeNumber })}
							</span>
						)}
						{item.durationWatched != null && item.durationWatched > 0 && (
							<span className="text-muted-foreground text-xs font-medium">
								{m.user_history_watched_minutes({ minutes: Math.floor(item.durationWatched / 60) })}
							</span>
						)}
					</div>
				</div>
			</Card>
		</Link>
	);
}
