import type { CurationSuspect } from "@reelvault/sdk/client";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Layers } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { translateCode } from "@/utils/translate-error";

/** Why the audit doubts a file's metadata match: what the name says against what is assigned, and the ways to fix it. */
export function CurationSuspectDetails({ suspect: item, mediaFileId }: { suspect: CurationSuspect; mediaFileId: string | null }) {
	// Only episodes carry season numbers, on the assigned side or in the file name.
	const isMovie = item.currentMetadata.seasonNumber === null && item.recognized.season === null;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-2">
				<div className="mt-1 flex flex-wrap gap-1.5">
					{item.reasons.map((r) => {
						const key = `${r.code}-${r.params ? JSON.stringify(r.params) : ""}`;
						if (r.severity === "high") {
							return (
								<Badge key={key} variant="destructive">
									<AlertTriangle className="size-3" />
									{r.code === "sequel_mismatch" && m.admin_media_part_mismatch()}
									{r.code === "year_mismatch" && m.admin_media_year_mismatch()}
									{r.code === "title_mismatch" && m.admin_media_low_similarity()}
									{r.code === "episode_mismatch" && m.admin_media_episode_mismatch()}
									{r.code === "season_mismatch" && m.admin_media_season_mismatch()}
									{r.code === "low_confidence" && m.admin_media_low_confidence()}
								</Badge>
							);
						}

						return (
							<Badge key={key} variant="warning">
								<AlertTriangle className="size-3" />
								{r.code === "year_mismatch" && m.admin_media_year_mismatch()}
								{r.code === "low_confidence" && m.admin_media_low_confidence()}
								{r.code === "title_mismatch" && m.admin_media_title_similarity()}
								{r.code === "episode_mismatch" && m.admin_media_episode_word()}
								{r.code === "season_mismatch" && m.admin_media_season_word()}
								{r.code === "sequel_mismatch" && m.admin_media_part()}
							</Badge>
						);
					})}
				</div>

				<div className="border-border/50 bg-muted/30 mt-1 flex flex-col gap-1 rounded-lg border p-2.5 text-xs">
					{item.reasons.map((r) => (
						<p key={`msg-${r.code}-${r.params ? JSON.stringify(r.params) : ""}`} className="text-muted-foreground">
							{m.admin_media_reason_bullet({ reason: translateCode(r.code, m.components_unknown_reason(), r.params) })}
						</p>
					))}
				</div>
			</div>

			<Card variant="muted" padding="dense">
				<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
					<Card size="xs" variant="subtle" padding="dense" className="gap-1">
						<span className="text-muted-foreground text-xs font-semibold">{m.admin_media_recognized_from_file()}</span>
						<p className="text-foreground text-sm font-bold">{item.recognized.title}</p>
						<div className="text-muted-foreground flex flex-wrap gap-2 text-xs">
							{item.recognized.year != null && item.recognized.year > 0 && (
								<span>{m.admin_media_year_label({ year: item.recognized.year })}</span>
							)}
							{!isMovie && item.recognized.season !== null && (
								<span>{m.admin_media_season_episode({ season: item.recognized.season, episode: item.recognized.episode ?? "?" })}</span>
							)}
						</div>
					</Card>

					<Card size="xs" variant="subtle" padding="dense" className="gap-1">
						<span className="text-muted-foreground text-xs font-semibold">{m.admin_media_current_metadata()}</span>
						<p className="text-foreground text-sm font-bold">{item.currentMetadata.title}</p>
						{item.currentMetadata.originalTitle &&
							item.currentMetadata.originalTitle.trim().toLowerCase() !== item.currentMetadata.title.trim().toLowerCase() && (
								<p className="text-muted-foreground text-xs italic">
									{m.admin_media_original_title_label({ title: item.currentMetadata.originalTitle })}
								</p>
							)}
						<div className="text-muted-foreground flex flex-wrap gap-2 text-xs">
							{item.currentMetadata.releaseDate && (
								<span>{m.admin_media_premiere_date_label({ date: item.currentMetadata.releaseDate.slice(0, 10) })}</span>
							)}
							{!isMovie && item.currentMetadata.seasonNumber !== null && (
								<span>
									{m.admin_media_season_episode({
										season: item.currentMetadata.seasonNumber,
										episode: item.currentMetadata.episodeNumber ?? "?",
									})}
								</span>
							)}
						</div>
					</Card>
				</div>
			</Card>

			<div className="flex flex-wrap items-center gap-2">
				<Link
					to="/admin/metadata/$id"
					params={{ id: item.currentMetadata.id }}
					preloadDelay={250}
					className={buttonVariants({ variant: "ghost", size: "sm", className: "h-8 text-muted-foreground text-xs" })}
				>
					{m.admin_media_view_metadata()}
				</Link>
				{mediaFileId !== null && (
					<>
						<Link
							to="/admin/media/$id"
							params={{ id: mediaFileId }}
							preloadDelay={250}
							className={buttonVariants({ variant: "ghost", size: "sm", className: "h-8 text-muted-foreground text-xs" })}
						>
							{m.admin_media_edit_file()}
						</Link>
						<Link
							to="/admin/media/$id/reassign"
							params={{ id: mediaFileId }}
							preloadDelay={250}
							className={buttonVariants({ variant: "default", size: "sm" })}
						>
							<Layers className="size-4" />
							<span>{m.admin_media_change_assignment()}</span>
						</Link>
					</>
				)}
			</div>
		</div>
	);
}
