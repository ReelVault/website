import { m } from "@/paraglide/messages";
import { newContentKind, type OptionalNewContentFields } from "@/utils/new-content-badge";

/** Only labels the server can actually supply: a ranking or the new-content fields. */
export type PosterCalloutKind = "top10" | "new_season" | "recently_added";

export function resolvePosterCallout(callout: "top10" | undefined, metadata: OptionalNewContentFields): PosterCalloutKind | null {
	if (callout === "top10") return "top10";

	const newContent = newContentKind(metadata);
	if (newContent === "episodes") return "new_season";
	if (newContent === "title") return "recently_added";

	return null;
}

/** One Netflix-style ribbon at the bottom of a poster; new-content detection stays in the shared util. */
export function PosterCallout({
	metadata,
	callout,
}: {
	metadata: { title: string } & OptionalNewContentFields;
	callout?: "top10" | undefined;
}) {
	const kind = resolvePosterCallout(callout, metadata);
	if (kind === null) return null;

	let label: string;
	let hint: string | null = null;
	if (kind === "top10") {
		label = m.web_top10_callout();
		// The card's accessible name already explains a Top 10 rank.
	} else {
		label = kind === "new_season" ? m.web_card_new_season_label() : m.web_card_recently_added_label();
		hint = m.web_card_new_content_aria({ title: metadata.title });
	}

	return (
		<span className="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto w-fit rounded-t-lg">
			<span className="bg-primary text-primary-foreground block rounded-t-lg px-2 py-1 text-center text-[11px] font-bold tracking-wide uppercase">
				{label}
			</span>
			{hint && <span className="sr-only">{hint}</span>}
		</span>
	);
}
