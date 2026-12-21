import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useContext } from "react";

import type { MetadataCardMetadata } from "@/client/utils/fields";
import { RatingBadge } from "@/components/rating-badge";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataPoster } from "@/utils/metadata-utils";

import { MetadataCardActionsContext } from "./metadata-card-actions-context";
import { MetadataCardActionsProvider } from "./metadata-card-actions-provider";
import { MetadataCardContextMenu } from "./metadata-card-context-menu";
import { MetadataCardDialogs } from "./metadata-card-dialogs";
import { MetadataCardPoster, MetadataCardPosterActions } from "./metadata-card-poster";
import { useLongPressContextMenu } from "./use-long-press-context-menu";
import { useMetadataCardActions } from "./use-metadata-card-actions";

interface MetadataCardProps {
	metadata: MetadataCardMetadata;
	size?: "default" | "lg";
	/** Fills the parent grid cell instead of holding a fixed width — for poster grids. */
	fluid?: boolean;
	/** One muted line under the year, such as why the title was recommended. */
	caption?: string | undefined;
	/** Server-owned ribbon; the card does not invent labels the DTO does not expose. */
	callout?: "top10" | undefined;
	/** Omits the genre chips, for rows that draw their own marker beside the poster. */
	hideGenres?: boolean | undefined;
	/** Overrides the card trigger name, e.g. to include a rank and play count. */
	accessibleLabel?: string | undefined;
}

/**
 * A title card. Inside a `MetadataCardActionsProvider` grid every card shares
 * one mutation set and one title-state entry; a standalone card wraps itself
 * in a private provider, which is the same one-card host it had before.
 */
export function MetadataCard(props: MetadataCardProps) {
	const host = useContext(MetadataCardActionsContext);
	if (host) return <MetadataCardBody {...props} />;

	return (
		<MetadataCardActionsProvider>
			<MetadataCardBody {...props} />
		</MetadataCardActionsProvider>
	);
}

function MetadataCardBody({
	metadata,
	size = "default",
	fluid = false,
	caption,
	callout,
	hideGenres = false,
	accessibleLabel,
}: MetadataCardProps) {
	const actions = useMetadataCardActions(metadata);
	const longPress = useLongPressContextMenu();

	const genres = metadata.genres ?? [];
	const rating = metadata.rating?.avgScore ?? 0;
	const poster = getMetadataPoster(metadata);
	const year = getYearFromDate(metadata.releaseDate);

	// Fluid cards take the grid cell's width, so rows and grids scale with the viewport.
	let widthClass = "w-full";
	if (!fluid) widthClass = size === "lg" ? "w-64" : "w-52";

	return (
		<>
			<ContextMenu>
				<div className={cn("group relative", widthClass)}>
					<ContextMenuTrigger
						render={<Link to="/details/$id" params={{ id: metadata.id }} preloadDelay={250} />}
						onMouseEnter={actions.handleInteract}
						onFocus={actions.handleInteract}
						onContextMenu={actions.handleInteract}
						onPointerDown={longPress.onPointerDown}
						onPointerMove={longPress.onPointerMove}
						onPointerUp={longPress.onPointerUp}
						onPointerCancel={longPress.onPointerCancel}
						onClickCapture={longPress.onClickCapture}
						aria-label={accessibleLabel ?? m.components_metadata_card_view_details_title({ title: metadata.title })}
						data-spatial
						onKeyDown={(event) => {
							// A keydown bubbled from nested content belongs to that control; this handler only activates the card link itself.
							if (event.target !== event.currentTarget) return;
							if (event.altKey || event.ctrlKey || event.metaKey) return;

							if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
								event.preventDefault();
								event.currentTarget.click();
							}
						}}
						className="group flex flex-col gap-3 [-webkit-touch-callout:none]"
					>
						<MetadataCardPoster
							metadata={metadata}
							size={size}
							fluid={fluid}
							callout={callout}
							poster={poster}
							isOnWatchlist={actions.isOnWatchlist}
						/>

						<div className="flex flex-col gap-0.5 px-1">
							<h3 className="text-foreground group-hover:text-primary group-focus-visible:text-primary line-clamp-1 text-sm font-semibold tracking-tight transition-colors">
								{metadata.title}
							</h3>
							<div className="flex items-center gap-2">
								<span className="text-muted-foreground text-xs font-bold">{year}</span>
								{!actions.hideRatingOverlay && rating > 0 && (
									<>
										<div className="bg-border h-1 w-1 rounded-full" />
										<RatingBadge score={rating} />
									</>
								)}
							</div>
							{caption && <p className="text-muted-foreground line-clamp-1 text-xs">{caption}</p>}
						</div>
					</ContextMenuTrigger>

					<MetadataCardPosterActions
						metadata={metadata}
						genres={genres}
						hideGenres={hideGenres}
						isWatched={actions.isWatched}
						isOnWatchlist={actions.isOnWatchlist}
						isInteracted={actions.isInteracted}
						isSuggestionLoading={actions.isSuggestionLoading}
						suggestion={actions.suggestion}
						canEdit={actions.canEdit}
						canRefresh={actions.canRefresh}
						isWatchlistPending={actions.isWatchlistPending}
						isMarkingWatched={actions.isMarkingWatched}
						isRefreshingImages={actions.isRefreshingImages}
						onAddToWatchlist={actions.handleAddToWatchlist}
						onMarkWatched={actions.handleMarkWatched}
						onMarkUnwatched={actions.handleMarkUnwatched}
						onCopyLink={actions.handleCopyLink}
						onCopyId={actions.handleCopyId}
						onOpenFileDetails={actions.handleOpenFileDetails}
						onOpenIdentify={actions.handleOpenIdentify}
						onWarmIdentify={actions.handleWarmIdentify}
						onWarmRefresh={actions.handleWarmRefresh}
						onRefreshMetadata={actions.handleRefreshMetadata}
						onRefreshImages={actions.handleRefreshImages}
					/>
				</div>

				<MetadataCardContextMenu
					title={metadata.title}
					metadataId={metadata.id}
					mediaFileId={actions.suggestion?.mediaFileId}
					isOnWatchlist={actions.isOnWatchlist}
					isWatchlistPending={actions.isWatchlistPending}
					isMarkingWatched={actions.isMarkingWatched}
					isRefreshingMetadata={actions.isRefreshingMetadata}
					isRefreshingImages={actions.isRefreshingImages}
					canEdit={actions.canEdit}
					canRefresh={actions.canRefresh}
					canAddToPlaylist={metadata.type === "movie"}
					onAddToWatchlist={actions.handleAddToWatchlist}
					isWatched={actions.isWatched}
					onMarkWatched={actions.handleMarkWatched}
					onMarkUnwatched={actions.handleMarkUnwatched}
					onCopyLink={actions.handleCopyLink}
					onCopyId={actions.handleCopyId}
					onOpenFileDetails={actions.handleOpenFileDetails}
					onOpenIdentify={actions.handleOpenIdentify}
					onWarmIdentify={actions.handleWarmIdentify}
					onWarmRefresh={actions.handleWarmRefresh}
					onRefreshMetadata={actions.handleRefreshMetadata}
					onRefreshImages={actions.handleRefreshImages}
				/>
			</ContextMenu>

			<MetadataCardDialogs
				metadataId={metadata.id}
				title={metadata.title}
				mediaType={metadata.type}
				year={year}
				canIdentify={actions.canEdit}
				identifyOpen={actions.identifyOpen}
				onIdentifyOpenChange={actions.setIdentifyOpen}
			/>
		</>
	);
}
