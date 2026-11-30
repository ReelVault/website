import type { SearchResult } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Building2, Clapperboard, Compass, Film, KeyRound, Layers, Tv, User } from "lucide-react";
import type { ReactNode } from "react";
import { resolveApiAssetUrl } from "@/client/client";
import { apiImageLoader } from "@/components/ui/api-image";
import { Badge } from "@/components/ui/badge";

/** Same footprint and focus treatment as MetadataCard, so search results sit on the shared poster grid. */
const POSTER_LINK_CLASS = "group flex w-full min-w-0 flex-col gap-3 outline-none";

/** The server sends a card-ready path (`/v1/images/<id>`); resolve it against the API origin. */
export function searchResultImage(item: SearchResult): string | undefined {
	return resolveApiAssetUrl(item.imagePath);
}

/** Cards show both pieces of card data when present, without a client-side date parser. */
export function searchResultSubtitle(item: SearchResult): string | undefined {
	if (item.subtitle !== undefined && item.year !== undefined) return `${item.subtitle} · ${item.year}`;

	return item.subtitle ?? (item.year === undefined ? undefined : String(item.year));
}

function PosterFrame({ children }: { children: ReactNode }) {
	return (
		<div className="bg-card ring-primary/0 ring-offset-background relative aspect-2/3 overflow-hidden rounded-xl ring-offset-2 transition-[box-shadow,transform] duration-200 group-hover:scale-[1.01] group-hover:ring-2 group-focus-visible:ring-2">
			{children}
		</div>
	);
}

function PosterCaption({ item }: { item: SearchResult }) {
	const subtitle = searchResultSubtitle(item);

	return (
		<div className="flex flex-col gap-0.5 px-1">
			<h3 className="text-foreground group-hover:text-primary group-focus-visible:text-primary line-clamp-2 text-sm font-semibold tracking-tight transition-colors">
				{item.title}
			</h3>
			{subtitle !== undefined && <p className="text-muted-foreground text-xs">{subtitle}</p>}
		</div>
	);
}

function posterSources(src: string, width: number): { src: string; srcSet: string } {
	return {
		src: apiImageLoader({ src, width, quality: 80 }),
		srcSet: `${apiImageLoader({ src, width, quality: 80 })} 1x, ${apiImageLoader({ src, width: width * 2, quality: 80 })} 2x`,
	};
}

function PosterArtwork({ item, icon }: { item: SearchResult; icon: ReactNode }) {
	const src = searchResultImage(item);

	return (
		<PosterFrame>
			{src ? (
				<img {...posterSources(src, 384)} alt="" loading="lazy" className="size-full object-cover" />
			) : (
				<span className="flex size-full items-center justify-center">
					<span aria-hidden="true" className="text-muted-foreground size-8">
						{icon}
					</span>
				</span>
			)}
		</PosterFrame>
	);
}

export function TitleSearchCard({ item }: { item: SearchResult }) {
	return (
		<Link to="/details/$id" params={{ id: item.id }} className={POSTER_LINK_CLASS}>
			<PosterArtwork item={item} icon={item.type === "tv_show" ? <Tv /> : <Film />} />
			<PosterCaption item={item} />
		</Link>
	);
}

export function PersonSearchCard({ item }: { item: SearchResult }) {
	return (
		<Link to="/person/$id" params={{ id: item.id }} className={POSTER_LINK_CLASS}>
			<PosterArtwork item={item} icon={<User />} />
			<PosterCaption item={item} />
		</Link>
	);
}

export function CollectionSearchCard({ item }: { item: SearchResult }) {
	const subtitle = searchResultSubtitle(item);
	const src = searchResultImage(item);

	return (
		<Link
			to="/collections/$id"
			params={{ id: item.id }}
			className="group cinema-surface hover:border-primary/50 focus-visible:ring-primary flex min-w-0 items-center gap-3 p-2.5 transition-colors outline-none focus-visible:ring-2"
		>
			<div className="bg-card aspect-video w-24 shrink-0 overflow-hidden rounded-lg">
				{src ? (
					<img {...posterSources(src, 256)} alt="" loading="lazy" className="size-full object-cover" />
				) : (
					<span className="flex size-full items-center justify-center">
						<Layers aria-hidden="true" className="text-muted-foreground size-6" />
					</span>
				)}
			</div>
			<span className="min-w-0 flex-1">
				<span
					className="text-foreground group-hover:text-primary block truncate text-sm font-semibold transition-colors"
					title={item.title}
				>
					{item.title}
				</span>
				{subtitle !== undefined && <span className="text-muted-foreground block truncate text-xs">{subtitle}</span>}
			</span>
		</Link>
	);
}

function TaxonomyCard({ item, to, icon }: { item: SearchResult; to: "/genres/$id" | "/keywords/$id" | "/companies/$id"; icon: ReactNode }) {
	return (
		<Badge variant="outline" size="lg" render={<Link to={to} params={{ id: item.id }} />}>
			<span aria-hidden="true">{icon}</span>
			{item.title}
		</Badge>
	);
}

export function GenreSearchCard({ item }: { item: SearchResult }) {
	return <TaxonomyCard item={item} to="/genres/$id" icon={<Compass aria-hidden="true" />} />;
}

export function KeywordSearchCard({ item }: { item: SearchResult }) {
	return <TaxonomyCard item={item} to="/keywords/$id" icon={<KeyRound aria-hidden="true" />} />;
}

export function CompanySearchCard({ item }: { item: SearchResult }) {
	return <TaxonomyCard item={item} to="/companies/$id" icon={<Building2 aria-hidden="true" />} />;
}

/** Episodes have no standalone page yet, so their card is informational rather than a broken link. */
export function EpisodeSearchCard({ item }: { item: SearchResult }) {
	return (
		<div className={POSTER_LINK_CLASS}>
			<PosterArtwork item={item} icon={<Clapperboard />} />
			<PosterCaption item={item} />
		</div>
	);
}

/** One card per server hit; the type comes from the search response, never from a local guess. */
export function SearchResultCard({ item }: { item: SearchResult }) {
	switch (item.type) {
		case "movie":
		case "tv_show":
			return <TitleSearchCard item={item} />;
		case "person":
			return <PersonSearchCard item={item} />;
		case "collection":
			return <CollectionSearchCard item={item} />;
		case "genre":
			return <GenreSearchCard item={item} />;
		case "keyword":
			return <KeywordSearchCard item={item} />;
		case "company":
			return <CompanySearchCard item={item} />;
		case "episode":
			return <EpisodeSearchCard item={item} />;
		default:
			return null;
	}
}
