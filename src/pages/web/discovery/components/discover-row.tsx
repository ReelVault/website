import type { RecommendationReason } from "@reelvault/sdk";
import { useId, useState } from "react";
import type { DiscoverMetadata } from "@/client/utils/fields";
import { MetadataCard } from "@/components/cards/metadata-card";
import { LazyRender } from "@/components/lazy-render";
import { SectionHeading } from "@/components/section-heading";
import { SimpleAnimation } from "@/components/simple-animation";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { RecommendationReasonDialog } from "./recommendation-reason-dialog";

export type DiscoverItem = DiscoverMetadata;

interface DiscoverRowProps {
	title: string;
	description: string;
	items: DiscoverItem[];
	/** Text under each card, keyed by metadata id. */
	captions?: ReadonlyMap<string, string> | undefined;
	/** Server reasons, keyed by metadata id; a card only offers "Why this?" when one exists. */
	reasons?: ReadonlyMap<string, RecommendationReason> | undefined;
}

export function DiscoverRow({ title, description, items, captions, reasons }: DiscoverRowProps) {
	const headingId = useId();
	const [selected, setSelected] = useState<{ title: string; reason: RecommendationReason } | null>(null);

	if (items.length === 0) return null;

	return (
		<SimpleAnimation direction="up" duration={260}>
			<section aria-labelledby={headingId} className="flex flex-col gap-7">
				<SectionHeading id={headingId} title={title} description={description} />
				<div className="poster-shelf">
					{items.map((item) => {
						const reason = reasons?.get(item.id);

						return (
							<LazyRender key={item.id} minHeight={320} rootMargin="350px 0px" className="flex min-w-0 justify-center">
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
						);
					})}
				</div>
				<RecommendationReasonDialog
					open={selected !== null}
					onOpenChange={(open) => {
						if (!open) setSelected(null);
					}}
					title={selected?.title ?? ""}
					reason={selected?.reason}
				/>
			</section>
		</SimpleAnimation>
	);
}
