import { Link } from "@tanstack/react-router";

import { RatingBadge } from "@/components/rating-badge";
import { ApiImage } from "@/components/ui/api-image";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataBackdrop, getMetadataPoster } from "@/utils/metadata-utils";

import type { CollectionMetadataItem } from "./collection-featured-item";

interface CollectionQueueCardProps {
	movie: CollectionMetadataItem;
	/** Position in the collection's order, counted from the first title. */
	order: number;
}

/** A title of the collection after the featured one: a 16:9 backdrop card with its place in the order. */
export function CollectionQueueCard({ movie, order }: CollectionQueueCardProps) {
	// Backdrops fill the 16:9 frame; a title without one falls back to its poster, cropped to the frame.
	const image = getMetadataBackdrop(movie) ?? getMetadataPoster(movie);

	return (
		<article className="min-w-0">
			<Link to="/details/$id" params={{ id: movie.id }} preloadDelay={250} className="group cinema-poster block">
				<AspectRatio ratio={16 / 9}>
					<div className="absolute inset-0 transition-transform duration-300 group-hover:scale-[1.03]">
						<ApiImage
							fileId={image?.id}
							cacheKey={image?.updatedAt}
							alt={movie.title}
							width={480}
							aspectRatio={16 / 9}
							className="size-full object-cover"
						/>
					</div>
					<div className="from-background/95 via-background/40 absolute inset-0 bg-linear-to-t to-transparent" />
					<Badge className="absolute top-3 left-3 min-w-9 justify-center">{order}</Badge>
					<p className="absolute right-4 bottom-4 left-4 line-clamp-2 text-lg leading-tight font-bold">{movie.title}</p>
				</AspectRatio>
			</Link>
			<div className="text-muted-foreground mt-3 flex items-center gap-3 px-1 text-sm">
				<span>{getYearFromDate(movie.releaseDate) || m.web_year_unknown()}</span>
				{(movie.rating?.avgScore ?? 0) > 0 && <RatingBadge score={movie.rating?.avgScore ?? 0} />}
			</div>
		</article>
	);
}
