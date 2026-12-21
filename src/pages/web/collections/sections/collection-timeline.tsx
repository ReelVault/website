import { Star } from "lucide-react";

import { AppEmptyState } from "@/components/app-states";
import { LazyRender } from "@/components/lazy-render";
import { SectionHeading } from "@/components/section-heading";
import { m } from "@/paraglide/messages";
import { formatRating } from "@/utils/format-utils";

import { CollectionFeaturedItem, type CollectionMetadataItem } from "../components/collection-featured-item";
import { CollectionQueueCard } from "../components/collection-queue-card";

interface CollectionTimelineProps {
	items: CollectionMetadataItem[];
}

export function CollectionTimeline({ items }: CollectionTimelineProps) {
	let ratingSum = 0;
	let ratedCount = 0;
	for (const item of items) {
		if (item.rating === undefined) continue;
		ratingSum += item.rating.avgScore;
		ratedCount += 1;
	}

	const averageRating = ratedCount > 0 ? ratingSum / ratedCount : null;
	const [first, ...rest] = items;

	return (
		<div className="cinema-canvas py-10 lg:py-24">
			<div className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
				<SectionHeading title={m.web_watch_queue()} description={m.web_collection_order_note()} />
				<div className="flex gap-6 text-sm">
					<div>
						<p className="text-muted-foreground text-sm">{m.web_average()}</p>
						<p className="text-primary mt-1 flex items-center gap-1 text-lg font-bold">
							{averageRating == null ? m.common_not_available() : formatRating(averageRating)}{" "}
							{averageRating != null && <Star className="size-3.5 fill-current" aria-hidden="true" />}
						</p>
					</div>
				</div>
			</div>

			{first ? (
				<div className="space-y-16">
					<CollectionFeaturedItem movie={first} />

					{rest.length > 0 && (
						<section>
							<SectionHeading title={m.web_collection_then_heading()} />
							<div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
								{rest.map((movie, index) => (
									<LazyRender key={movie.id} minHeight={240} rootMargin="350px 0px">
										{() => <CollectionQueueCard movie={movie} order={index + 2} />}
									</LazyRender>
								))}
							</div>
						</section>
					)}
				</div>
			) : (
				<AppEmptyState title={m.web_collection_no_titles()} />
			)}
		</div>
	);
}
