import type { MetadataState } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { Bookmark, Check, Play, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

import { useTitleState } from "@/client/hooks/use-title-state";
import type { MetadataCardMetadata } from "@/client/utils/fields";
import { DecorAnchor } from "@/components/decor/decor-anchor";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { m } from "@/paraglide/messages";
import { resumePlaySearch } from "@/utils/episode-play-navigation";
import type { getMetadataPoster } from "@/utils/metadata-utils";

import { ApiImage } from "../ui/api-image";
import { MetadataCardDropdownMenu } from "./metadata-card-dropdown-menu";
import { MetadataCardGenreBadges } from "./metadata-card-genre-badges";
import { PosterCallout } from "./poster-callout";

/** Poster artwork only: the play, menu and genre controls live in MetadataCardPosterActions, outside the card link. */
export function MetadataCardPoster({
	metadata,
	size = "default",
	fluid = false,
	poster,
	callout,
	isOnWatchlist,
}: {
	metadata: MetadataCardMetadata & { state?: MetadataState | undefined };
	size?: "default" | "lg";
	/** Grid-cell width: request a larger image since the cell grows with the viewport. */
	fluid?: boolean;
	poster?: ReturnType<typeof getMetadataPoster>;
	/** Server-supplied ranking ribbon; new-content labels are derived from the metadata fields. */
	callout?: "top10" | undefined;
	isOnWatchlist?: boolean;
}) {
	let imageWidth = size === "lg" ? 256 : 208;
	let imageSizes = `${imageWidth}px`;
	if (fluid) {
		imageWidth = 320;
		imageSizes = "(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 300px";
	}

	const watchStatus = useTitleState(metadata.id, metadata.state) ?? { status: "unwatched" as const, progressPercent: null };
	const onWatchlistTitle = isOnWatchlist === true ? m.components_on_watchlist_title() : undefined;
	const watchedTitle = watchStatus.status === "watched" ? m.components_watched_title() : undefined;

	return (
		<div className="cinema-poster pointer-events-none z-20 group-focus-visible:ring-2">
			<AspectRatio ratio={2 / 3}>
				<ApiImage
					fileId={poster?.id}
					cacheKey={poster?.updatedAt}
					alt={metadata.title}
					width={imageWidth}
					aspectRatio={2 / 3}
					sizes={imageSizes}
					className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
				/>

				<DecorAnchor name="card" />

				<PosterCallout metadata={metadata} callout={callout} />

				{/* Subtle Watch Status & Quick Actions (Top Left) */}
				<div className="absolute top-2.5 left-2.5 z-30 flex items-center gap-1.5">
					{isOnWatchlist === true && (
						<div
							role="img"
							aria-label={onWatchlistTitle}
							className="bg-accent/90 text-accent-foreground flex size-8 items-center justify-center rounded-full shadow-md"
							title={onWatchlistTitle}
						>
							<Bookmark className="size-4 fill-current" aria-hidden="true" />
						</div>
					)}
					{watchStatus.status === "watched" && (
						<div
							role="img"
							aria-label={watchedTitle}
							className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full shadow-md"
							title={watchedTitle}
						>
							<Check className="size-4" strokeWidth={3} aria-hidden="true" />
						</div>
					)}
				</div>

				{watchStatus.status === "in_progress" && watchStatus.progressPercent !== null && (
					<Progress
						value={watchStatus.progressPercent}
						aria-label={m.components_watch_progress_aria({ percent: watchStatus.progressPercent })}
						className="absolute inset-x-0 bottom-0 z-30"
					/>
				)}
			</AspectRatio>
		</div>
	);
}

/** Genre chips, play button and options menu, layered over the poster as siblings of the card link (never inside it). */
export function MetadataCardPosterActions({
	metadata,
	genres,
	hideGenres = false,
	isInteracted,
	isSuggestionLoading,
	suggestion,
	canEdit,
	canRefresh,
	isOnWatchlist,
	isWatchlistPending,
	isMarkingWatched,
	isRefreshingImages,
	isWatched,
	onAddToWatchlist,
	onMarkWatched,
	onMarkUnwatched,
	onCopyLink,
	onCopyId,
	onOpenFileDetails,
	onOpenIdentify,
	onWarmIdentify,
	onWarmRefresh,
	onRefreshMetadata,
	onRefreshImages,
}: {
	metadata: MetadataCardMetadata;
	genres: NonNullable<MetadataCardMetadata["genres"]>;
	/** Omits the genre chips, for rows that draw their own marker beside the poster. */
	hideGenres?: boolean | undefined;
	isInteracted: boolean;
	isSuggestionLoading: boolean;
	suggestion?: { mediaFileId?: string; resumePositionSeconds?: number | null } | null;
	canEdit: boolean;
	canRefresh: boolean;
	isOnWatchlist?: boolean;
	isWatchlistPending: boolean;
	isMarkingWatched?: boolean;
	isRefreshingImages?: boolean;
	isWatched: boolean;
	onAddToWatchlist: () => void;
	onMarkWatched?: () => void;
	onMarkUnwatched?: () => void;
	onCopyLink: () => void;
	onCopyId: () => void;
	onOpenFileDetails: () => void;
	onOpenIdentify: () => void;
	onRefreshMetadata: () => void;
	onRefreshImages: () => void;
	/** Intent warmers forwarded to the menu items (hover/focus chunk prefetch). */
	onWarmIdentify?: (() => void) | undefined;
	onWarmRefresh?: (() => void) | undefined;
}) {
	let overlayAction: ReactNode = null;
	if (suggestion?.mediaFileId) {
		overlayAction = (
			<Button
				shape="pill"
				size="icon-xl"
				aria-label={m.components_metadata_card_play_title({ title: metadata.title })}
				className="pointer-events-auto group-hover:scale-105"
				nativeButton={false}
				render={
					<Link
						to="/player/$id"
						params={{ id: suggestion.mediaFileId }}
						search={resumePlaySearch(suggestion.resumePositionSeconds)}
						preloadDelay={250}
					/>
				}
			>
				<Play className="size-6 fill-current pl-0.5" aria-hidden="true" />
			</Button>
		);
	} else if (isInteracted && isSuggestionLoading) {
		overlayAction = (
			<Button shape="pill" size="icon-lg" disabled aria-label={m.components_metadata_card_loading_player()} className="pointer-events-auto">
				<RefreshCw className="size-5 animate-spin" aria-hidden="true" />
			</Button>
		);
	}

	return (
		<div className="pointer-events-none absolute inset-x-0 top-0 z-30">
			<AspectRatio ratio={2 / 3}>
				{/* Genre Tags (Clean static badges, non-jittery) */}
				{!hideGenres && <MetadataCardGenreBadges genres={genres} />}

				<div className="bg-background/40 pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
					{overlayAction}

					{/* Action Menu (Bottom Right corner of the poster) */}
					<div className="pointer-events-auto absolute right-3 bottom-3">
						<MetadataCardDropdownMenu
							title={metadata.title}
							metadataId={metadata.id}
							mediaFileId={suggestion?.mediaFileId}
							isOnWatchlist={isOnWatchlist}
							isWatchlistPending={isWatchlistPending}
							isMarkingWatched={isMarkingWatched}
							isRefreshingImages={isRefreshingImages}
							canEdit={canEdit}
							canRefresh={canRefresh}
							onAddToWatchlist={onAddToWatchlist}
							isWatched={isWatched}
							canAddToPlaylist={metadata.type === "movie"}
							onMarkWatched={onMarkWatched}
							onMarkUnwatched={onMarkUnwatched}
							onCopyLink={onCopyLink}
							onCopyId={onCopyId}
							onOpenFileDetails={onOpenFileDetails}
							onOpenIdentify={onOpenIdentify}
							onWarmIdentify={onWarmIdentify}
							onWarmRefresh={onWarmRefresh}
							onRefreshMetadata={onRefreshMetadata}
							onRefreshImages={onRefreshImages}
						/>
					</div>
				</div>
			</AspectRatio>
		</div>
	);
}
