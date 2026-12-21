import { Play } from "lucide-react";

import { ApiImage } from "@/components/ui/api-image";

interface DetailsEpisodeThumbnailProps {
	imageId?: string | null;
	episodeTitle: string;
	mediaFileId?: string;
}

/** Episode artwork only: the hover play affordance is decorative; the card link (or the play action beside it) carries the player navigation and its controls sit outside the thumbnail. */
export function DetailsEpisodeThumbnail({ imageId, episodeTitle, mediaFileId }: DetailsEpisodeThumbnailProps) {
	return (
		<div className="relative shrink-0">
			<div className="border-border group-hover:border-primary/30 relative aspect-video w-full overflow-hidden rounded-lg border shadow-md transition-[border-color,box-shadow] duration-300 group-hover:shadow-xl md:w-48 lg:w-56">
				<ApiImage
					fileId={imageId}
					alt={episodeTitle}
					width={256}
					aspectRatio={16 / 9}
					sizes="(max-width: 768px) 100vw, 224px"
					className="object-cover group-hover:scale-[1.03]"
				/>
				{mediaFileId && (
					<div
						aria-hidden="true"
						className="bg-background/20 pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
					>
						<div className="bg-primary/90 rounded-full p-3 shadow-lg">
							<Play className="text-primary-foreground size-5 fill-current pl-0.5" aria-hidden="true" />
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
