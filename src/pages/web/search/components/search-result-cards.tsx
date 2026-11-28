import { Link } from "@tanstack/react-router";
import { Compass, Layers, User } from "lucide-react";
import type { ReactNode } from "react";
import { ApiImage } from "@/components/ui/api-image";
import { Badge } from "@/components/ui/badge";

export interface SearchResultItem {
	id: string;
	title: string;
	type: string | undefined;
	imageId: string | null;
	imageUpdatedAt: Date | string | null;
}

/** Same footprint and focus treatment as MetadataCard, so search results sit on the shared poster grid. */
const POSTER_LINK_CLASS = "group flex w-full min-w-0 flex-col gap-3 outline-none";

function PosterFrame({ children }: { children: ReactNode }) {
	return (
		<div className="bg-card ring-primary/0 ring-offset-background relative aspect-2/3 overflow-hidden rounded-xl ring-offset-2 transition-[box-shadow,transform] duration-200 group-hover:scale-[1.01] group-hover:ring-2 group-focus-visible:ring-2">
			{children}
		</div>
	);
}

function PosterCaption({ title, subtitle }: { title: string; subtitle?: string | undefined }) {
	return (
		<div className="flex flex-col gap-0.5 px-1">
			<h3 className="text-foreground group-hover:text-primary group-focus-visible:text-primary line-clamp-2 text-sm font-semibold tracking-tight transition-colors">
				{title}
			</h3>
			{subtitle !== undefined && <p className="text-muted-foreground text-xs">{subtitle}</p>}
		</div>
	);
}

export function PersonSearchCard({ item }: { item: SearchResultItem }) {
	return (
		<Link to="/person/$id" params={{ id: item.id }} className={POSTER_LINK_CLASS}>
			<PosterFrame>
				{item.imageId ? (
					<ApiImage
						fileId={item.imageId}
						cacheKey={item.imageUpdatedAt}
						alt={item.title}
						width={208}
						aspectRatio={2 / 3}
						zoom
						className="size-full object-cover"
					/>
				) : (
					<span className="flex size-full items-center justify-center">
						<User aria-hidden="true" className="text-muted-foreground size-8" />
					</span>
				)}
			</PosterFrame>
			<PosterCaption title={item.title} />
		</Link>
	);
}

export function CollectionSearchCard({ item }: { item: SearchResultItem }) {
	return (
		<Link
			to="/collections/$id"
			params={{ id: item.id }}
			className="group cinema-surface hover:border-primary/50 focus-visible:ring-primary flex min-w-0 items-center gap-3 p-2.5 transition-colors outline-none focus-visible:ring-2"
		>
			<div className="bg-card aspect-video w-24 shrink-0 overflow-hidden rounded-lg">
				{item.imageId ? (
					<ApiImage
						fileId={item.imageId}
						cacheKey={item.imageUpdatedAt}
						alt=""
						width={192}
						aspectRatio={16 / 9}
						zoom
						className="size-full object-cover"
					/>
				) : (
					<span className="flex size-full items-center justify-center">
						<Layers aria-hidden="true" className="text-muted-foreground size-6" />
					</span>
				)}
			</div>
			<span
				className="text-foreground group-hover:text-primary min-w-0 flex-1 truncate text-sm font-semibold transition-colors"
				title={item.title}
			>
				{item.title}
			</span>
		</Link>
	);
}

export function GenreSearchCard({ item }: { item: SearchResultItem }) {
	return (
		<Badge variant="outline" size="lg" render={<Link to="/genres/$id" params={{ id: item.id }} />}>
			<Compass aria-hidden="true" />
			{item.title}
		</Badge>
	);
}
