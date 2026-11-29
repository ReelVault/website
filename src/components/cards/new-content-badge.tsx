import type { MetadataType } from "@reelvault/sdk";
import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";
import { hasNewContent, type OptionalNewContentFields } from "@/utils/new-content-badge";

/** Small card marker for media added in the last 14 days. */
export function NewContentBadge({ metadata }: { metadata: { type: MetadataType; title: string } & OptionalNewContentFields }) {
	if (!hasNewContent(metadata)) return null;

	const label =
		metadata.newContent === "episodes" || (metadata.newContent === undefined && metadata.type === "tv_show")
			? m.web_card_new_episodes_badge()
			: m.web_card_new_badge();

	return (
		<Badge size="sm" variant="primary" title={String(label)} aria-label={m.web_card_new_content_aria({ title: metadata.title })}>
			{label}
		</Badge>
	);
}
