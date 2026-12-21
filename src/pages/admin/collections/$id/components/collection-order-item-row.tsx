import type { CollectionSortMode } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";

import { ApiImage } from "@/components/ui/api-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataPoster } from "@/utils/metadata-utils";

export interface OrderItem {
	id: string;
	title: string;
	type: "movie" | "tv_show";
	releaseDate?: string | null;
	images?: Array<{ imageType: string; data: { id: string; updatedAt: string } | null }>;
}

interface CollectionOrderItemRowProps {
	item: OrderItem;
	index: number;
	totalCount: number;
	sortMode: CollectionSortMode;
	isSubmitting: boolean;
	onMoveItem: (index: number, direction: -1 | 1) => void;
}

export function CollectionOrderItemRow({ item, index, totalCount, sortMode, isSubmitting, onMoveItem }: CollectionOrderItemRowProps) {
	const posterId = getMetadataPoster(item)?.id;

	return (
		<li>
			<Card variant="muted" padding="dense" orientation="horizontal" className="items-center gap-3">
				<div className="bg-muted/60 flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg">
					{posterId ? (
						<ApiImage
							fileId={posterId}
							cacheKey={getMetadataPoster(item)?.updatedAt}
							alt=""
							width={44}
							aspectRatio={2 / 3}
							className="object-cover"
						/>
					) : (
						<GripVertical className="text-muted-foreground size-4" aria-hidden="true" />
					)}
				</div>
				<div className="min-w-0 flex-1">
					<Link
						to="/admin/metadata/$id"
						params={{ id: item.id }}
						preloadDelay={250}
						className="text-foreground hover:text-primary block truncate text-sm font-semibold hover:underline"
					>
						{item.title}
					</Link>
					<p className="text-muted-foreground text-xs">
						{m.admin_collections_type_year({
							type: item.type === "movie" ? m.common_movie_word() : m.common_series_word(),
							year: getYearFromDate(item.releaseDate),
						})}
					</p>
				</div>
				<Badge variant="secondary" size="sm" font="mono" className="hidden sm:inline-flex">
					{m.common_rank_number({ index: index + 1 })}
				</Badge>
				{sortMode === "manual" && (
					<div className="flex flex-col gap-1">
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							onClick={() => onMoveItem(index, -1)}
							disabled={index === 0 || isSubmitting}
							aria-label={m.admin_collections_move_named_up({ title: item.title })}
						>
							<ArrowUp className="size-3.5" />
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							onClick={() => onMoveItem(index, 1)}
							disabled={index === totalCount - 1 || isSubmitting}
							aria-label={m.admin_collections_move_named_down({ title: item.title })}
						>
							<ArrowDown className="size-3.5" />
						</Button>
					</div>
				)}
			</Card>
		</li>
	);
}
