import { Star } from "lucide-react";
import type { ComponentProps } from "react";

import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";
import { formatRating } from "@/utils/format-utils";

/**
 * Average score with a gold star. One recipe for cards, poster overlays and the details hero,
 * so the score reads the same (and stays legible) everywhere.
 */
export function RatingBadge({
	score,
	size = "sm",
	...props
}: { score: number } & Omit<ComponentProps<typeof Badge>, "variant" | "children">) {
	const value = formatRating(score);

	return (
		<Badge variant="rating" size={size} role="img" aria-label={m.components_rating_value_aria({ value })} {...props}>
			<Star aria-hidden="true" />
			<span aria-hidden="true">{value}</span>
		</Badge>
	);
}
