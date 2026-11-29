import { Link } from "@tanstack/react-router";
import { Building2, Clapperboard, ExternalLink, Monitor, Tag } from "lucide-react";
import { formatProviderShortName, getProviderUrl } from "@/client/utils/provider-links";
import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";
import { type DetailsMediaTechnical, getMediaSpecBadges, getMediaSpecBitrates } from "@/utils/details-media-badges";

interface DetailsHeaderSpecsProps {
	directors: Array<{ id: string; name: string }>;
	studios: Array<{ id: string; name: string }>;
	keywords?: Array<{ id: string; name: string }>;
	providers?: Array<{ id: string; name: string; externalId: string }>;
	mediaType: "movie" | "tv_show";
	technical?: DetailsMediaTechnical | null;
}

export function DetailsHeaderSpecs({ directors, studios, keywords, providers, mediaType, technical }: DetailsHeaderSpecsProps) {
	// TV shows have no series-level directors (TMDB carries creators separately),
	// so the empty section is hidden instead of showing "no data".
	const showDirecting = directors.length > 0;
	const badges = getMediaSpecBadges(technical);
	const bitrates = getMediaSpecBitrates(technical);
	const hasBitrates = bitrates.video !== null || bitrates.audio !== null;

	return (
		<div className="border-border/70 mt-8 flex flex-col gap-4 border-y py-5">
			<div className="flex flex-col gap-6">
				{showDirecting ? (
					<div className="flex flex-col gap-1.5">
						<span className="text-muted-foreground flex items-center gap-2 text-xs font-semibold">
							<Clapperboard className="text-primary size-3.5" aria-hidden="true" />
							{m.web_directed_by()}
						</span>
						<div className="flex flex-wrap gap-x-3 gap-y-1">
							{directors.map((director) => (
								<Badge key={director.id} variant="outline" size="lg" render={<Link to="/person/$id" params={{ id: director.id }} />}>
									{director.name}
								</Badge>
							))}
						</div>
					</div>
				) : null}

				<div className="flex flex-col gap-1.5">
					<span className="text-muted-foreground flex items-center gap-2 text-xs font-semibold">
						<Building2 className="text-primary size-3.5" aria-hidden="true" /> {m.admin_companies_word()}
					</span>
					{studios.length > 0 ? (
						<div className="flex flex-wrap gap-1.5">
							{studios.map((studio) => (
								<Badge key={studio.id} variant="outline" size="lg" render={<Link to="/companies/$id" params={{ id: studio.id }} />}>
									{studio.name}
								</Badge>
							))}
						</div>
					) : (
						<span className="text-muted-foreground text-sm font-medium">{m.common_no_data()}</span>
					)}
				</div>

				{keywords && keywords.length > 0 && (
					<div className="flex flex-col gap-2">
						<span className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold">
							<Tag className="text-primary size-3.5" aria-hidden="true" /> {m.admin_nav_keywords()}
						</span>
						<div className="flex flex-wrap gap-1.5">
							{keywords.map((keyword) => (
								<Badge key={keyword.id} variant="muted" size="lg" render={<Link to="/keywords/$id" params={{ id: keyword.id }} />}>
									{m.web_keyword_hashtag({ name: keyword.name })}
								</Badge>
							))}
						</div>
					</div>
				)}
				{badges.length > 0 || hasBitrates ? (
					<div className="flex flex-col gap-2">
						<span className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold">
							<Monitor className="text-primary size-3.5" aria-hidden="true" /> {m.web_specs_media()}
						</span>
						<div className="flex flex-wrap items-center gap-1.5">
							{badges.map((badge) => (
								<Badge key={badge.id} variant="muted" size="lg">
									{badge.label}
								</Badge>
							))}
							{bitrates.video && (
								<Badge key="video-bitrate" variant="outline" size="lg">
									{m.web_specs_video_bitrate({ value: bitrates.video })}
								</Badge>
							)}
							{bitrates.audio && (
								<Badge key="audio-bitrate" variant="outline" size="lg">
									{m.web_specs_audio_bitrate({ value: bitrates.audio })}
								</Badge>
							)}
						</div>
					</div>
				) : null}
			</div>

			{providers && providers.length > 0 && (
				<div className="border-border/40 flex flex-wrap items-center gap-2 border-t pt-3">
					<span className="text-muted-foreground min-w-20 text-xs font-semibold">{m.web_providers_label()}</span>
					<div className="flex flex-wrap gap-1.5">
						{providers.map((p) => {
							const url = getProviderUrl(p.name, p.externalId, mediaType);
							if (!url) return null;

							return (
								<Badge
									key={p.id || `${p.name}-${p.externalId}`}
									variant="outline"
									size="lg"
									render={<Link to={url} target="_blank" rel="noopener noreferrer" />}
								>
									<ExternalLink className="text-primary size-3" aria-hidden="true" />
									<span>{formatProviderShortName(p.name)}</span>
								</Badge>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}
