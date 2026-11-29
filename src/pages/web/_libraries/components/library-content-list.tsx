import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import type { metadataCardFields } from "@/client/utils/fields";
import { ApiImage } from "@/components/ui/api-image";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataPoster } from "@/utils/metadata-utils";

type CardMetadata = RequireFields<MetadataWithRelation, typeof metadataCardFields>;

/** Compact rows use the same server-provided titles as the grid; no client-side paging or filtering. */
export function LibraryContentList({ items }: { items: CardMetadata[] }) {
	return (
		<ul className="cinema-shell flex flex-col divide-y py-6">
			{items.map((item) => {
				const poster = getMetadataPoster(item);
				const year = getYearFromDate(item.releaseDate);

				return (
					<li key={item.id}>
						<Link
							to="/details/$id"
							params={{ id: item.id }}
							className="focus-visible:ring-ring -mx-2 flex min-h-16 items-center gap-4 rounded-lg px-2 py-2 outline-none focus-visible:ring-3"
						>
							<span className="bg-muted relative size-10 shrink-0 overflow-hidden rounded-md sm:size-12">
								<ApiImage fileId={poster?.id} cacheKey={poster?.updatedAt} alt={item.title} width={96} />
							</span>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="truncate text-sm font-semibold sm:text-base">{item.title}</span>
								<span className="text-muted-foreground truncate text-xs">
									{year}
									{item.genres.length > 0 && ` · ${item.genres.map((genre) => genre.name).join(", ")}`}
								</span>
							</span>
							<span className="text-muted-foreground hidden text-xs tabular-nums sm:block">
								{item.rating.avgScore > 0 ? item.rating.avgScore.toFixed(1) : ""}
							</span>
						</Link>
					</li>
				);
			})}
		</ul>
	);
}
