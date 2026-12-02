import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Building2, Clapperboard, ExternalLink, Monitor, Tag } from "lucide-react";
import type { ReactNode } from "react";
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

/** One fact: a small labelled heading with its chips below. Every fact uses this shape. */
function Fact({ icon, label, className, children }: { icon: ReactNode; label: string; className?: string; children: ReactNode }) {
	return (
		<div className={cn("flex flex-col gap-2", className)}>
			<span className="text-muted-foreground flex items-center gap-2 text-xs font-semibold">
				{icon}
				{label}
			</span>
			{children}
		</div>
	);
}

export function DetailsHeaderSpecs({ directors, studios, keywords, providers, mediaType, technical }: DetailsHeaderSpecsProps) {
	// TV shows have no series-level directors (TMDB carries creators separately),
	// so the empty fact is hidden instead of showing "no data".
	const showDirecting = directors.length > 0;
	const badges = getMediaSpecBadges(technical);
	const bitrates = getMediaSpecBitrates(technical);
	const hasBitrates = bitrates.video !== null || bitrates.audio !== null;
	const visibleProviders = (providers ?? []).flatMap((p) => {
		const url = getProviderUrl(p.name, p.externalId, mediaType);

		return url ? [{ ...p, url }] : [];
	});

	return (
		<div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
			{showDirecting ? (
				<Fact icon={<Clapperboard className="text-primary size-3.5" aria-hidden="true" />} label={m.web_directed_by()}>
					<div className="flex flex-wrap gap-1.5">
						{directors.map((director) => (
							<Badge key={director.id} variant="outline" size="lg" render={<Link to="/person/$id" params={{ id: director.id }} />}>
								{director.name}
							</Badge>
						))}
					</div>
				</Fact>
			) : null}

			<Fact icon={<Building2 className="text-primary size-3.5" aria-hidden="true" />} label={m.admin_companies_word()}>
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
			</Fact>

			{badges.length > 0 || hasBitrates ? (
				<Fact icon={<Monitor className="text-primary size-3.5" aria-hidden="true" />} label={m.web_specs_media()}>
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
				</Fact>
			) : null}

			{visibleProviders.length > 0 && (
				<Fact icon={<ExternalLink className="text-primary size-3.5" aria-hidden="true" />} label={m.web_providers_label()}>
					<div className="flex flex-wrap gap-1.5">
						{visibleProviders.map((p) => (
							<Badge
								key={p.id || `${p.name}-${p.externalId}`}
								variant="outline"
								size="lg"
								render={<Link to={p.url} target="_blank" rel="noopener noreferrer" />}
							>
								<span>{formatProviderShortName(p.name)}</span>
							</Badge>
						))}
					</div>
				</Fact>
			)}

			{keywords && keywords.length > 0 && (
				<Fact icon={<Tag className="text-primary size-3.5" aria-hidden="true" />} label={m.admin_nav_keywords()} className="md:col-span-2">
					<div className="flex flex-wrap gap-1.5">
						{keywords.map((keyword) => (
							<Badge key={keyword.id} variant="muted" size="lg" render={<Link to="/keywords/$id" params={{ id: keyword.id }} />}>
								{m.web_keyword_hashtag({ name: keyword.name })}
							</Badge>
						))}
					</div>
				</Fact>
			)}
		</div>
	);
}
