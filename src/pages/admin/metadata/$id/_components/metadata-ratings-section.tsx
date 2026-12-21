import { ExternalLink, Star, ThumbsUp } from "lucide-react";

import { formatProviderName, formatProviderShortName, getProviderUrl } from "@/client/utils/provider-links";
import { AppEmptyState } from "@/components/app-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { formatNumber, formatRating } from "@/utils/format-utils";
import { safeExternalHref } from "@/utils/safe-link";

import type { MetadataEditorRow } from "./types";

export function MetadataRatingsSection({ metadata }: { metadata: MetadataEditorRow }) {
	const scores = metadata.rating?.scores ?? [];
	const avgScore = metadata.rating?.avgScore ?? 0;
	const formattedAvg = formatRating(avgScore);

	return (
		<AdminSection title={m.admin_metadata_ratings_section()}>
			<div className="flex flex-col gap-4">
				<Card variant="subtle" padding="compact">
					<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
						<div className="flex items-center gap-4">
							<div className="border-warning/20 bg-warning/10 text-warning flex size-14 shrink-0 items-center justify-center rounded-2xl border shadow-xs">
								<Star className="fill-warning size-7" />
							</div>
							<div>
								<div className="flex items-baseline gap-2">
									<span className="text-foreground text-3xl font-extrabold tracking-tight sm:text-4xl">{formattedAvg}</span>
									<span className="text-muted-foreground text-sm font-semibold">{m.admin_metadata_rating_out_of()}</span>
								</div>
								<p className="text-muted-foreground text-xs">{m.admin_metadata_aggregated_rating()}</p>
							</div>
						</div>

						<div className="border-border/50 flex items-center gap-2 border-t pt-3 sm:border-t-0 sm:pt-0">
							<Badge variant="secondary" size="sm">
								<ThumbsUp className="text-primary size-3" />
								<span>{m.admin_metadata_rating_sources_total({ count: scores.length })}</span>
							</Badge>
						</div>
					</div>
				</Card>

				{scores.length > 0 ? (
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{scores.map((score) => (
							<RatingCard key={`${score.source}-${score.metadataId}`} score={score} metadata={metadata} />
						))}
					</div>
				) : (
					<AppEmptyState
						icon={Star}
						title={m.admin_metadata_no_detailed_ratings()}
						description={m.admin_metadata_no_ratings_hint()}
						className="min-h-0"
					/>
				)}
			</div>
		</AdminSection>
	);
}

function RatingCard({
	score,
	metadata,
}: {
	score: NonNullable<MetadataEditorRow["rating"]>["scores"][number];
	metadata: MetadataEditorRow;
}) {
	const matchingProvider = (metadata.externalIds ?? []).find((p) => p.name.toLowerCase() === score.source.toLowerCase());
	const resolvedUrl = safeExternalHref(
		score.url ?? (matchingProvider ? getProviderUrl(matchingProvider.name, matchingProvider.externalId, metadata.type) : null),
	);
	const shortSource = formatProviderShortName(score.source);
	const displayName = score.label ?? formatProviderName(score.source);
	const percentage = Math.round(Math.min(100, Math.max(0, (score.value / (score.maxValue || 10)) * 100)));

	return (
		<Card variant="subtle" padding="compact" className="justify-between gap-3">
			<div>
				<div className="flex items-start justify-between gap-2">
					<div>
						<h4 className="text-foreground text-sm font-semibold">{displayName}</h4>
						<span className="text-muted-foreground text-xs">{m.admin_metadata_source_site_label({ source: shortSource })}</span>
					</div>

					<span className="border-warning/20 bg-warning/10 text-warning flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold">
						<Star className="size-3 fill-current" />
						<span>
							{formatRating(score.value)}
							<span className="font-normal opacity-70">{m.admin_metadata_score_of_max({ max: score.maxValue })}</span>
						</span>
					</span>
				</div>

				<div className="mt-3 flex flex-col gap-1.5">
					<div className="text-muted-foreground flex items-center justify-between text-xs">
						<span>{m.admin_score_percent()}</span>
						<span className="text-foreground font-mono font-semibold">{m.common_percent_value({ value: percentage })}</span>
					</div>
					<Progress value={percentage} size="sm" />
				</div>
			</div>

			<div className="border-border/40 flex items-center justify-between gap-2 border-t pt-2.5">
				<span className="text-muted-foreground text-xs">
					{score.votes > 0 ? m.admin_metadata_votes_count({ votes: formatNumber(score.votes) }) : m.admin_metadata_no_vote_count()}
				</span>

				{resolvedUrl && (
					<Button
						variant="primary-ghost"
						size="sm"
						nativeButton={false}
						render={
							<a href={resolvedUrl} target="_blank" rel="noopener noreferrer" aria-label={m.admin_metadata_rating_source_profile()} />
						}
					>
						<span>{m.user_profile_page_title()}</span>
						<ExternalLink className="size-3" />
					</Button>
				)}
			</div>
		</Card>
	);
}
