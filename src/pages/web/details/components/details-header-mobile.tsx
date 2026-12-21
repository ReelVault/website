import { Link } from "@tanstack/react-router";
import { Calendar, Flame } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { RatingBadge } from "@/components/rating-badge";
import { ApiImage } from "@/components/ui/api-image";
import { Badge } from "@/components/ui/badge";
import { useMediaQuery } from "@/hooks/use-media-query";
import { m } from "@/paraglide/messages";
import { genresIcons } from "@/utils/genres-icons";

/** Mirrors the Tailwind `lg` breakpoint below, which hides this header. */
const DESKTOP_POSTER_QUERY = "(min-width: 64rem)";

interface DetailsHeaderMobileProps {
	title: string;
	originalTitle?: string | null;
	posterId?: string;
	posterUpdatedAt?: string | Date;
	avgScore?: number;
	year?: string | number;
	genres?: Array<{ id: string; name: string }>;
}

export function DetailsHeaderMobile({ title, originalTitle, posterId, posterUpdatedAt, avgScore, year, genres }: DetailsHeaderMobileProps) {
	// The desktop header renders its own poster from `lg` up; priority images fetch
	// even when display:none, so mount this one only where it can actually be seen.
	const isDesktopPoster = useMediaQuery(DESKTOP_POSTER_QUERY);

	return (
		<div className="flex gap-4 lg:hidden">
			<div className="border-border/80 bg-card relative w-28 shrink-0 self-start overflow-hidden rounded-xl border shadow-lg">
				<div className="aspect-2/3">
					{!isDesktopPoster && (
						<ApiImage
							fileId={posterId}
							cacheKey={posterUpdatedAt}
							alt={title || m.web_details_poster_alt()}
							width={224}
							aspectRatio={2 / 3}
							priority
							sizes="112px"
							className="object-cover"
						/>
					)}
				</div>
				{avgScore != null && avgScore > 0 && <RatingBadge score={avgScore} className="absolute bottom-1.5 left-1.5" />}
			</div>
			<PageHeader contained={false} bordered={false} className="min-w-0 flex-1" title={title} titleClassName="text-3xl sm:text-4xl">
				{originalTitle && originalTitle.trim() !== "" && originalTitle.toLowerCase() !== title.toLowerCase() && (
					<p className="text-muted-foreground/80 mt-1 text-sm font-medium italic">{originalTitle}</p>
				)}
				<div className="flex flex-wrap items-center gap-2">
					{year && year !== "N/A" && (
						<Badge key={`m-${year}`} size="lg" variant="outline">
							<Calendar className="text-secondary size-3.5" />
							{year}
						</Badge>
					)}
					{genres?.slice(0, 3).map((genre) => {
						const GenreIcon = genresIcons[genre.name] ?? Flame;

						return (
							<Badge key={`m-${genre.id}`} size="lg" variant="outline" render={<Link to="/genres/$id" params={{ id: genre.id }} />}>
								<GenreIcon className="text-primary size-3.5" />
								{genre.name}
							</Badge>
						);
					})}
				</div>
			</PageHeader>
		</div>
	);
}
