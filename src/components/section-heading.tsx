import type { ReactNode } from "react";

import { DecorAnchor } from "@/components/decor/decor-anchor";

/**
 * The one section heading of the catalog pages: an h2 with an optional line of context
 * and an optional action (such as "See all") aligned to its right.
 */
export function SectionHeading({
	title,
	description,
	action,
	id,
}: {
	title: string;
	description?: string | undefined;
	action?: ReactNode;
	id?: string;
}) {
	return (
		<div className="flex items-end justify-between gap-4">
			<div className="cinema-section-heading relative min-w-0">
				<DecorAnchor name="section-heading" />
				<h2 id={id}>{title}</h2>
				{description && <p>{description}</p>}
			</div>
			{action && <div className="shrink-0">{action}</div>}
		</div>
	);
}
