import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import type { ReactNode } from "react";

import { formatProviderShortName, getProviderUrl } from "@/client/utils/provider-links";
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

/** One fact: a small muted label over its values. Values are plain text, one per line, or tags when `wrap` is set. */
function Fact({ label, wrap = false, className, children }: { label: string; wrap?: boolean; className?: string; children: ReactNode }) {
	return (
		<div className={cn("flex min-w-0 flex-col gap-2", className)}>
			<span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{label}</span>
			<div className={cn(wrap ? "flex flex-wrap gap-1.5" : "flex flex-col gap-0.5 text-sm leading-relaxed")}>{children}</div>
		</div>
	);
}

const valueLinkClass = "hover:text-primary w-fit underline-offset-4 transition-colors hover:underline";
const tagClass = "bg-muted/50 text-muted-foreground hover:text-foreground rounded-full px-2.5 py-0.5 text-xs transition-colors";

export function DetailsHeaderSpecs({ directors, studios, keywords, providers, mediaType, technical }: DetailsHeaderSpecsProps) {
	// TV shows have no series-level directors (TMDB carries creators separately),
	// so the empty fact is hidden instead of showing "no data".
	const showDirecting = directors.length > 0;
	const badges = getMediaSpecBadges(technical);
	const bitrates = getMediaSpecBitrates(technical);
	const specLines: string[] = [
		...badges.map((badge) => badge.label),
		...(bitrates.video ? [m.web_specs_video_bitrate({ value: bitrates.video })] : []),
		...(bitrates.audio ? [m.web_specs_audio_bitrate({ value: bitrates.audio })] : []),
	];
	const visibleProviders = (providers ?? []).flatMap((p) => {
		const url = getProviderUrl(p.name, p.externalId, mediaType);

		return url ? [{ ...p, url }] : [];
	});

	return (
		<div className="flex flex-col gap-8">
			<div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
				{showDirecting ? (
					<Fact label={m.web_directed_by()}>
						{directors.map((director) => (
							<Link key={director.id} to="/person/$id" params={{ id: director.id }} preloadDelay={250} className={valueLinkClass}>
								{director.name}
							</Link>
						))}
					</Fact>
				) : null}

				<Fact label={m.admin_companies_word()}>
					{studios.length > 0 ? (
						studios.map((studio) => (
							<Link key={studio.id} to="/companies/$id" params={{ id: studio.id }} className={valueLinkClass}>
								{studio.name}
							</Link>
						))
					) : (
						<span className="text-muted-foreground">{m.common_no_data()}</span>
					)}
				</Fact>

				{specLines.length > 0 ? (
					<Fact label={m.web_specs_media()}>
						{specLines.map((line) => (
							<span key={line}>{line}</span>
						))}
					</Fact>
				) : null}

				{visibleProviders.length > 0 ? (
					<Fact label={m.web_providers_label()}>
						{visibleProviders.map((p) => (
							<Link
								key={p.id || `${p.name}-${p.externalId}`}
								to={p.url}
								target="_blank"
								rel="noopener noreferrer"
								className={valueLinkClass}
							>
								{formatProviderShortName(p.name)}
							</Link>
						))}
					</Fact>
				) : null}
			</div>

			{keywords && keywords.length > 0 ? (
				<Fact label={m.admin_nav_keywords()} wrap>
					{keywords.map((keyword) => (
						<Link key={keyword.id} to="/keywords/$id" params={{ id: keyword.id }} className={tagClass}>
							{m.web_keyword_hashtag({ name: keyword.name })}
						</Link>
					))}
				</Fact>
			) : null}
		</div>
	);
}
