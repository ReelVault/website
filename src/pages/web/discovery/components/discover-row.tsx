import type { DiscoverResponse } from "@reelvault/sdk";
import { useId } from "react";
import { MetadataCard } from "@/components/cards/metadata-card";
import { LazyRender } from "@/components/lazy-render";
import { SectionHeading } from "@/components/section-heading";
import { SimpleAnimation } from "@/components/simple-animation";

export type DiscoverItem = DiscoverResponse["recommendations"][number];

interface DiscoverRowProps {
	title: string;
	description: string;
	items: DiscoverItem[];
	/** Text under each card, keyed by metadata id. */
	captions?: ReadonlyMap<string, string> | undefined;
}

export function DiscoverRow({ title, description, items, captions }: DiscoverRowProps) {
	const headingId = useId();

	if (items.length === 0) return null;

	return (
		<SimpleAnimation direction="up" duration={260}>
			<section aria-labelledby={headingId} className="flex flex-col gap-7">
				<SectionHeading id={headingId} title={title} description={description} />
				<div className="poster-shelf">
					{items.map((item) => (
						<LazyRender key={item.id} minHeight={320} rootMargin="350px 0px" className="flex min-w-0 justify-center">
							{() => <MetadataCard metadata={item} fluid caption={captions?.get(item.id)} />}
						</LazyRender>
					))}
				</div>
			</section>
		</SimpleAnimation>
	);
}
