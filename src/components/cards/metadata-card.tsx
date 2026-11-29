import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { startTransition } from "react";
import { useHideRatingOverlay } from "@/client/hooks/use-profiles";
import type { metadataCardFields } from "@/client/utils/fields";
import { RatingBadge } from "@/components/rating-badge";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataPoster } from "@/utils/metadata-utils";
import type { OptionalNewContentFields } from "@/utils/new-content-badge";
import { MetadataCardContextMenu } from "./metadata-card-context-menu";
import { MetadataCardDialogs } from "./metadata-card-dialogs";
import { MetadataCardPoster } from "./metadata-card-poster";
import { useLongPressContextMenu } from "./use-long-press-context-menu";
import { useMetadataCardActions } from "./use-metadata-card-actions";

export function MetadataCard({
	metadata,
	size = "default",
	fluid = false,
	transitionName,
	caption,
	callout,
	rank,
	accessibleLabel,
}: {
	metadata: RequireFields<MetadataWithRelation, typeof metadataCardFields> & OptionalNewContentFields;
	size?: "default" | "lg";
	/** Fills the parent grid cell instead of holding a fixed width — for poster grids. */
	fluid?: boolean;
	/**
	 * `<ViewTransition>` name for the poster (shared element). Set it in only one
	 * place at once with the same name (e.g. library grid ↔ details hero),
	 * so the "share" transition smoothly carries the poster between pages.
	 */
	transitionName?: string;
	/** One muted line under the year, such as why the title was recommended. */
	caption?: string | undefined;
	/** Server-owned ribbon; the card does not invent labels the DTO does not expose. */
	callout?: "top10" | undefined;
	/** Server rank rendered over the poster (Top 10 shelves). */
	rank?: number | undefined;
	/** Overrides the card trigger name, e.g. to include a rank and play count. */
	accessibleLabel?: string | undefined;
}) {
	const navigate = useNavigate();
	const actions = useMetadataCardActions(metadata);
	const hideRatingOverlay = useHideRatingOverlay();
	const longPress = useLongPressContextMenu();

	const genres = metadata.genres;
	const poster = getMetadataPoster(metadata);
	const year = getYearFromDate(metadata.releaseDate);

	// Fluid cards take the grid cell's width, so rows and grids scale with the viewport.
	let widthClass = "w-full";
	if (!fluid) widthClass = size === "lg" ? "w-64" : "w-52";

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger
					onMouseEnter={actions.handleInteract}
					onFocus={actions.handleInteract}
					onContextMenu={actions.handleInteract}
					onPointerDown={longPress.onPointerDown}
					onPointerMove={longPress.onPointerMove}
					onPointerUp={longPress.onPointerUp}
					onPointerCancel={longPress.onPointerCancel}
					onClickCapture={longPress.onClickCapture}
					tabIndex={0}
					role="link"
					aria-label={accessibleLabel ?? m.components_metadata_card_view_details_title({ title: metadata.title })}
					data-spatial
					onKeyDown={(event) => {
						// Enter on a nested control (play, menu, genre chip) belongs to that control.
						if (event.target !== event.currentTarget) return;

						if (event.key === "Enter") {
							event.preventDefault();
							// Transition consumes the navigation promise without leaving it floating.
							startTransition(() => navigate({ to: "/details/$id", params: { id: metadata.id } }));
						}
					}}
					className={cn("group relative flex flex-col gap-3", widthClass)}
				>
					{/* POSTER CONTAINER — viewTransitionName pairs the poster with the page hero
					    details on navigation (router View Transitions, globals.css). */}
					<MetadataCardPoster
						metadata={metadata}
						size={size}
						fluid={fluid}
						transitionName={transitionName}
						callout={callout}
						rank={rank}
						poster={poster}
						genres={genres}
						isOnWatchlist={actions.isOnWatchlist}
						isInteracted={actions.isInteracted}
						isSuggestionLoading={actions.isSuggestionLoading}
						suggestion={actions.suggestion}
						canEdit={actions.canEdit}
						canRefresh={actions.canRefresh}
						isWatchlistPending={actions.isWatchlistPending}
						isMarkingWatched={actions.isMarkingWatched}
						onAddToWatchlist={actions.handleAddToWatchlist}
						onMarkWatched={actions.handleMarkWatched}
						onCopyLink={actions.handleCopyLink}
						onCopyId={actions.handleCopyId}
						onOpenFileDetails={actions.handleOpenFileDetails}
						onOpenIdentify={actions.handleOpenIdentify}
						onRefreshMetadata={actions.handleRefreshMetadata}
						onRefreshImages={actions.handleRefreshImages}
					/>

					<div className="flex flex-col gap-0.5 px-1">
						<h3 className="text-foreground group-hover:text-primary group-focus-visible:text-primary line-clamp-1 text-sm font-semibold tracking-tight transition-colors">
							{metadata.title}
						</h3>
						<div className="flex items-center gap-2">
							<span className="text-muted-foreground text-xs font-bold">{year}</span>
							{!hideRatingOverlay && metadata.rating.avgScore > 0 && (
								<>
									<div className="bg-border h-1 w-1 rounded-full" />
									<RatingBadge score={metadata.rating.avgScore} />
								</>
							)}
						</div>
						{caption && <p className="text-muted-foreground line-clamp-1 text-xs">{caption}</p>}
					</div>

					{/* Link covering the whole card — visual hit area; navigation is handled by the named trigger above */}
					<Link
						to="/details/$id"
						params={{ id: metadata.id }}
						tabIndex={-1}
						aria-hidden="true"
						className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none"
					/>
				</ContextMenuTrigger>

				<MetadataCardContextMenu
					title={metadata.title}
					metadataId={metadata.id}
					mediaFileId={actions.suggestion?.mediaFileId}
					isOnWatchlist={actions.isOnWatchlist}
					isWatchlistPending={actions.isWatchlistPending}
					isMarkingWatched={actions.isMarkingWatched}
					canEdit={actions.canEdit}
					canRefresh={actions.canRefresh}
					onAddToWatchlist={actions.handleAddToWatchlist}
					onMarkWatched={actions.handleMarkWatched}
					onCopyLink={actions.handleCopyLink}
					onCopyId={actions.handleCopyId}
					onOpenFileDetails={actions.handleOpenFileDetails}
					onOpenIdentify={actions.handleOpenIdentify}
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
