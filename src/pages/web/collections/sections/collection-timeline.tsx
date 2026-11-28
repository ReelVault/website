import { Star } from "lucide-react";
import { AppEmptyState } from "@/components/app-states";
import { SectionHeading } from "@/components/section-heading";
import { m } from "@/paraglide/messages";
import { formatRating } from "@/utils/format-utils";
import { type CollectionMetadataItem, CollectionTimelineItem } from "../components/collection-timeline-item";

interface CollectionTimelineProps {
	items: CollectionMetadataItem[];
}

export function CollectionTimeline({ items }: CollectionTimelineProps) {
	let ratingSum = 0;
	for (const item of items) {
		ratingSum += item.rating.avgScore;
	}

	const averageRating = items.length > 0 ? ratingSum / items.length : null;

	return (
		<main className="cinema-shell py-10 lg:py-24">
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

			{items.length > 0 ? (
				<div className="space-y-12">
					{items.map((movie, index) => (
						<CollectionTimelineItem key={movie.id} movie={movie} index={index} />
					))}
				</div>
			) : (
				<AppEmptyState title={m.web_collection_no_titles()} />
			)}
		</main>
	);
}
