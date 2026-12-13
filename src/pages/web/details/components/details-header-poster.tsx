import { RatingBadge } from "@/components/rating-badge";
import { ApiImage } from "@/components/ui/api-image";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useMediaQuery } from "@/hooks/use-media-query";
import { m } from "@/paraglide/messages";
import { formatRating } from "@/utils/format-utils";
import { safeExternalHref } from "@/utils/safe-link";
import { DetailsUserRating } from "./details-user-rating";

/** Mirrors the Tailwind `lg` breakpoint below, which hides this poster. */
const DESKTOP_POSTER_QUERY = "(min-width: 64rem)";

interface RatingScore {
	source: string;
	url?: string | null;
	label?: string | null;
	value: number;
	maxValue: number;
	votes: number;
}

interface DetailsHeaderPosterProps {
	metadataId: string;
	title?: string | null;
	posterId?: string;
	posterUpdatedAt?: string | Date;
	/** Absent when the row no longer carries the rating relation; the badge then hides. */
	rating?:
		| {
				avgScore?: number;
				scores: RatingScore[];
		  }
		| undefined;
}

export function DetailsHeaderPoster({ metadataId, title, posterId, posterUpdatedAt, rating }: DetailsHeaderPosterProps) {
	const avgScore = rating?.avgScore ?? 0;
	const scores = rating?.scores ?? [];
	// The mobile header renders its own poster below `lg`; priority images fetch even
	// when display:none, so mount this one only where it can actually be seen.
	const isDesktopPoster = useMediaQuery(DESKTOP_POSTER_QUERY);

	return (
		<div className="hidden space-y-4 lg:sticky lg:top-[calc(var(--sticky-top)+1.5rem)] lg:block lg:w-[clamp(17.5rem,21vw,30rem)] lg:shrink-0">
			<div className="group relative mx-auto w-full lg:mx-0">
				<div className="border-border/80 bg-card relative overflow-hidden rounded-xl border shadow-2xl">
					<div className="aspect-2/3">
						{isDesktopPoster && (
							<ApiImage
								fileId={posterId}
								cacheKey={posterUpdatedAt}
								alt={title ?? m.web_details_poster_alt()}
								width={384}
								aspectRatio={2 / 3}
								priority
								className="object-cover group-hover:scale-[1.02]"
							/>
						)}
					</div>

					{avgScore > 0 && (
						<div className="absolute bottom-3 left-3">
							<Tooltip>
								<TooltipTrigger render={<RatingBadge score={avgScore} size="lg" tabIndex={0} />} />
								<TooltipContent className="flex flex-col items-start justify-center">
									{scores.map((r) => {
										const href = safeExternalHref(r.url);

										return (
											<span key={r.source} className="flex items-center gap-1">
												{href ? (
													<a
														href={href}
														target="_blank"
														rel="noopener noreferrer"
														className="hover:text-foreground underline decoration-dotted underline-offset-2"
													>
														{r.label ?? r.source.toUpperCase()}
													</a>
												) : (
													<span>{r.label ?? r.source.toUpperCase()}</span>
												)}
												<span>
													{m.web_rating_source_score({ value: formatRating(r.value), max: r.maxValue })}
													{r.votes > 0 ? ` (${r.votes})` : ""}
												</span>
											</span>
										);
									})}
								</TooltipContent>
							</Tooltip>
						</div>
					)}
				</div>
			</div>
			<div className="flex w-full items-center justify-center">
				<DetailsUserRating metadataId={metadataId} />
			</div>
		</div>
	);
}
