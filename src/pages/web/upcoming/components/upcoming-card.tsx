import type { DiscoverCard } from "@reelvault/sdk/client";
import { Link } from "@tanstack/react-router";

import { resolveApiAssetUrl } from "@/client/client";
import { useDiscoverCardTarget } from "@/client/hooks/use-discover-card-target";
import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";

import { cardEpisodeLabel } from "../utils/upcoming-calendar";

/** One calendar entry: the poster links to its title, and availability comes from the server card. */
export function UpcomingCard({ card }: { card: DiscoverCard }) {
	const target = useDiscoverCardTarget(card, { resolvePlayable: false });
	const poster = resolveApiAssetUrl(card.imagePath);
	const episodeLabel = cardEpisodeLabel(card);
	const content = (
		<>
			{poster ? (
				<img src={poster} alt="" className="bg-muted h-32 w-20 shrink-0 rounded-lg object-cover" />
			) : (
				<div className="bg-muted h-32 w-20 shrink-0 rounded-lg" aria-hidden="true" />
			)}
			<div className="flex min-w-0 flex-col gap-1.5 py-1">
				<h4 className="text-foreground group-hover:text-primary line-clamp-2 text-sm font-semibold">{card.title}</h4>
				{card.subtitle && <p className="text-muted-foreground line-clamp-1 text-xs">{card.subtitle}</p>}
				<p className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
					<span>{card.type === "movie" ? m.web_upcoming_movie_label() : m.web_upcoming_type_episode()}</span>
					{episodeLabel && <span>{episodeLabel}</span>}
				</p>
				<div>
					<Badge variant={card.available ? "success" : "muted"} size="xs">
						{card.available ? m.web_upcoming_available() : m.web_upcoming_unavailable()}
					</Badge>
				</div>
			</div>
		</>
	);
	const className = "group flex min-w-0 gap-3 rounded-xl p-2";

	if (target.detailsId !== undefined) {
		return (
			<Link
				to="/details/$id"
				params={{ id: target.detailsId }}
				preloadDelay={250}
				aria-label={m.web_upcoming_open_title({ title: card.title })}
				className={className}
			>
				{content}
			</Link>
		);
	}

	return (
		<Link
			to="/search"
			search={{ q: card.subtitle ?? card.title }}
			preloadDelay={250}
			aria-label={m.web_upcoming_search_title({ title: card.title })}
			className={className}
		>
			{content}
		</Link>
	);
}
