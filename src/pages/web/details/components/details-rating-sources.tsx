import type { MetadataWithRelation } from "@reelvault/sdk";
import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { formatRating } from "@/utils/format-utils";
import { safeExternalHref } from "@/utils/safe-link";

type RatingScore = MetadataWithRelation["rating"]["scores"][number];

/** Every provider score the details DTO sends, each with its own server label and value. */
export function DetailsRatingSources({ rating }: { rating?: { avgScore?: number | null; scores: readonly RatingScore[] } | undefined }) {
	const scores = rating?.scores ?? [];
	const avgScore = rating?.avgScore;
	let breakdown: ReactNode = null;

	if (scores.length > 0) {
		breakdown = (
			<ul className="flex flex-wrap gap-2">
				{scores.map((score) => {
					const label = score.label?.trim() ? score.label : score.source;
					const href = safeExternalHref(score.url);

					return (
						<li
							key={`${score.source}-${score.label ?? ""}-${score.value}-${score.votes}`}
							className="border-border bg-muted/30 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border px-3 py-2 text-sm"
						>
							<span className="font-semibold">{label}</span>
							<span className="tabular-nums">{m.web_rating_source_score({ value: formatRating(score.value), max: score.maxValue })}</span>
							{score.votes > 0 && (
								<span className="text-muted-foreground text-xs">{m.web_rating_source_votes({ count: score.votes })}</span>
							)}
							{href && (
								<a
									href={href}
									target="_blank"
									rel="noopener noreferrer"
									aria-label={m.web_rating_source_link_aria({ source: label })}
									className="text-primary hover:underline"
								>
									<ExternalLink className="size-3" aria-hidden="true" />
								</a>
							)}
						</li>
					);
				})}
			</ul>
		);
	} else if (avgScore != null && avgScore > 0) {
		breakdown = <p className="text-sm">{m.web_rating_sources_aggregate({ score: formatRating(avgScore) })}</p>;
	}

	return (
		<section className="mt-8 flex flex-col gap-2" aria-label={m.web_rating_sources_label()}>
			<h2 className="text-muted-foreground text-xs font-semibold">{m.web_rating_sources_label()}</h2>
			{breakdown}
		</section>
	);
}
