import type { RecommendationReason } from "@reelvault/sdk";
import { useId, useState } from "react";

import type { DiscoverCardMetadata } from "@/client/utils/fields";
import { MetadataCard } from "@/components/cards/metadata-card";
import { PosterCarousel, PosterRowSkeleton, ROW_ITEM_CLASS } from "@/components/cards/poster-row";
import { LazyRender } from "@/components/lazy-render";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { CarouselItem } from "@/components/ui/carousel";
import { m } from "@/paraglide/messages";

import { RecommendationReasonDialog } from "./recommendation-reason-dialog";

interface DiscoverRowProps {
	title: string;
	description: string;
	items: DiscoverCardMetadata[];
	/** The shelf is still loading: the heading shows with placeholder cards. */
	isLoading?: boolean | undefined;
	/** Text under each card, keyed by metadata id. */
	captions?: ReadonlyMap<string, string> | undefined;
	/** Server reasons, keyed by metadata id; a card only offers "Why this?" when one exists. */
	reasons?: ReadonlyMap<string, RecommendationReason> | undefined;
}

export function DiscoverRow({ title, description, items, isLoading, captions, reasons }: DiscoverRowProps) {
	const headingId = useId();
	const [selected, setSelected] = useState<{ title: string; reason: RecommendationReason } | null>(null);

	if (isLoading) {
		return (
			<section aria-labelledby={headingId} className="flex flex-col gap-7">
				<SectionHeading id={headingId} title={title} description={description} />
				<PosterRowSkeleton label={m.components_states_loading()} />
			</section>
		);
	}

	if (items.length === 0) return null;

	return (
		<section aria-labelledby={headingId} className="flex flex-col gap-7">
			<SectionHeading id={headingId} title={title} description={description} />
			<PosterCarousel label={title}>
				{items.map((item, index) => {
					const reason = reasons?.get(item.id);

					return (
						<CarouselItem
							key={item.id}
							aria-label={m.common_slide_position({ current: index + 1, total: items.length })}
							className={ROW_ITEM_CLASS}
						>
							<LazyRender minHeight={320} rootMargin="350px 0px">
								{() => (
									<div className="flex min-w-0 flex-col gap-1">
										<MetadataCard metadata={item} fluid caption={captions?.get(item.id)} />
										{reason && (
											<Button
												type="button"
												variant="ghost"
												size="xs"
												className="relative z-20 self-start"
												aria-label={m.web_why_this_action({ title: item.title })}
												onClick={() => setSelected({ title: item.title, reason })}
											>
												{m.web_why_this_action_short()}
											</Button>
										)}
									</div>
								)}
							</LazyRender>
						</CarouselItem>
					);
				})}
			</PosterCarousel>
			<RecommendationReasonDialog
				open={selected !== null}
				onOpenChange={(open) => {
					if (!open) setSelected(null);
				}}
				title={selected?.title ?? ""}
				reason={selected?.reason}
			/>
		</section>
	);
}
