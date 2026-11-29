import type { MetadataType } from "@reelvault/sdk";
import { m } from "@/paraglide/messages";
import { newContentKind, type OptionalNewContentFields } from "@/utils/new-content-badge";

/** Netflix-style ribbon at the bottom of a poster, not a badge in the metadata line. */
export function NewContentLabel({ metadata }: { metadata: { type: MetadataType; title: string } & OptionalNewContentFields }) {
	const kind = newContentKind(metadata);
	if (kind === null) return null;

	const label = kind === "episodes" ? m.web_card_new_season_label() : m.web_card_recently_added_label();

	return (
		<span
			role="img"
			aria-label={m.web_card_new_content_aria({ title: metadata.title })}
			title={String(label)}
			className="bg-primary text-primary-foreground pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto w-fit rounded-t-lg px-2 py-1.5 text-center text-[11px] font-bold tracking-wide uppercase"
		>
			{label}
		</span>
	);
}
