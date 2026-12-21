import { cn } from "cn";
import { LayoutGrid } from "lucide-react";

import { ApiImage } from "@/components/ui/api-image";

export interface CollectionPosterImage {
	imageId: string;
	updatedAt: Date | string | null;
}

/** Typical CSS width of a collection card in the grid; each tile asks for its share of it. */
const COLLAGE_CARD_CSS_WIDTH = 640;

interface CollectionPosterCollageProps {
	posterImages?: Array<CollectionPosterImage | null | undefined> | null;
	/** CSS width the collage spans. Cards use the grid width; full-bleed surfaces pass their own. */
	cssWidth?: number;
	className?: string;
}

export function CollectionPosterCollage({ posterImages, cssWidth = COLLAGE_CARD_CSS_WIDTH, className }: CollectionPosterCollageProps) {
	if (!posterImages || posterImages.length === 0) return null;

	const slice = posterImages.slice(0, 6);
	const count = slice.length;
	// Tile width follows the collage: one tile per poster across its width. The DPR scaling happens in ApiImage.
	const tileWidth = Math.ceil(cssWidth / count);

	return (
		<div
			className={cn(
				"bg-border absolute inset-0 grid gap-px",
				{
					"grid-cols-1": count <= 1,
					"grid-cols-2": count === 2,
					"grid-cols-3": count === 3,
					"grid-cols-4": count === 4,
					"grid-cols-5": count === 5,
					"grid-cols-6": count >= 6,
				},
				className,
			)}
		>
			{(() => {
				const keyCounts = new Map<string, number>();

				return slice.map((poster) => {
					const base = poster?.imageId ?? "placeholder";
					const occurrence = (keyCounts.get(base) ?? 0) + 1;
					keyCounts.set(base, occurrence);
					const uniqueKey = `${base}-${occurrence}`;

					return poster ? (
						<ApiImage
							key={uniqueKey}
							fileId={poster.imageId}
							cacheKey={poster.updatedAt}
							alt=""
							width={tileWidth}
							aspectRatio={2 / 3}
							className="object-cover"
						/>
					) : (
						<div key={uniqueKey} className="bg-muted/60 text-muted-foreground flex items-center justify-center">
							<LayoutGrid className="size-5" />
						</div>
					);
				});
			})()}
		</div>
	);
}
