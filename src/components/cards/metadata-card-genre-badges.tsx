import { Link } from "@tanstack/react-router";

import { m } from "@/paraglide/messages";

interface GenreItem {
	id: string;
	name: string;
}

interface MetadataCardGenreBadgesProps {
	genres: GenreItem[];
}

const CHIP_CLASS = "border-border/70 bg-background/85 h-7 items-center rounded-md border text-xs font-semibold backdrop-blur-sm";
const GENRE_LINK_CLASS = `${CHIP_CLASS} text-foreground hover:bg-background focus-visible:ring-ring pointer-events-auto min-w-0 max-w-full px-2 transition-colors outline-none focus-visible:ring-2`;

/**
 * One readable genre chip (links to the genre page) plus a "+N" count for the rest.
 * Hovering or focusing the card swaps the count for the remaining genres, stacked under the first.
 */
export function MetadataCardGenreBadges({ genres }: MetadataCardGenreBadgesProps) {
	const [first, ...others] = genres;
	if (!first) return null;

	return (
		<div className="pointer-events-none absolute top-2.5 right-2.5 z-30 flex max-w-[calc(100%-3.5rem)] flex-col items-end gap-1">
			<div className="flex max-w-full items-center gap-1">
				<Link to="/genres/$id" params={{ id: first.id }} preloadDelay={250} className={`${GENRE_LINK_CLASS} flex`}>
					<span className="truncate">{first.name}</span>
				</Link>
				{others.length > 0 && (
					<span
						aria-hidden="true"
						className={`${CHIP_CLASS} text-muted-foreground flex shrink-0 px-1.5 group-focus-within:hidden group-hover:hidden`}
					>
						{m.components_genre_more_count({ count: others.length })}
					</span>
				)}
			</div>
			{others.map((genre) => (
				<Link
					key={genre.id}
					to="/genres/$id"
					params={{ id: genre.id }}
					preloadDelay={250}
					className={`${GENRE_LINK_CLASS} hidden group-focus-within:flex group-hover:flex`}
				>
					<span className="truncate">{genre.name}</span>
				</Link>
			))}
		</div>
	);
}
