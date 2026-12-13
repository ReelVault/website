import { Link } from "@tanstack/react-router";
import { Check, EyeOff, Info, Pin, PinOff, Play, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import type { useContinueWatching } from "@/client/hooks/use-continue-watching";
import { ConfirmAction } from "@/components/confirm-action";
import { ApiImage } from "@/components/ui/api-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuGroup,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";

type ContinueWatchingItem = ReturnType<typeof useContinueWatching>["items"][number];

function getEpisodeBadgeLabel(item: ContinueWatchingItem): string {
	if (!item.episode) return m.common_movie_word();

	const absoluteSuffix = item.episode.absoluteNumber != null ? ` · #${item.episode.absoluteNumber}` : "";

	return `S${item.episode.seasonNumber} : E${item.episode.episodeNumber}${absoluteSuffix}`;
}

function isCardBusy(flags: {
	isResetting?: boolean;
	isMarkingWatched?: boolean;
	isDismissing?: boolean;
	isRestoring?: boolean;
	isPinning?: boolean;
}): boolean {
	return (
		flags.isResetting === true ||
		flags.isMarkingWatched === true ||
		flags.isDismissing === true ||
		flags.isRestoring === true ||
		flags.isPinning === true
	);
}

interface CardActionState {
	item: ContinueWatchingItem;
	isBusy: boolean;
	showPin: boolean;
	showMarkWatched: boolean;
	showDismiss: boolean;
	showRestore: boolean;
	showRemoveProgress: boolean;
	isMarkingWatched?: boolean;
	isPinning?: boolean;
	isRestoring?: boolean;
	isDismissing?: boolean;
	handlers: {
		reset: () => void;
		/** Opens the remove-progress confirmation for the menu item; the button path confirms through its own trigger. */
		requestReset: () => void;
		markWatched: () => void;
		dismiss: () => void;
		restore: () => void;
		togglePin: () => void;
	};
}

function CardPreview({ item }: { item: ContinueWatchingItem }) {
	const isEpisode = Boolean(item.episode);
	const episodeBadgeLabel = getEpisodeBadgeLabel(item);
	const pinnedLabel = item.pinned ? m.components_cw_pinned() : undefined;

	// The card link covers the tile; the play button and quick actions sit above it, and decorative layers pass clicks through.
	return (
		<div className="relative block aspect-video overflow-hidden">
			<Link
				to="/details/$id"
				params={{ id: item.metadata.id }}
				preloadDelay={250}
				aria-label={m.components_metadata_card_view_details_title({ title: item.metadata.title })}
				className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none"
			/>

			<ApiImage
				fileId={item.backdropId}
				cacheKey={item.backdropUpdatedAt}
				alt={item.metadata.title}
				fill
				sizes="(max-width: 640px) 85vw, (max-width: 1024px) 50vw, 20vw"
				zoom
			/>

			<div className="from-background via-background/40 pointer-events-none absolute inset-0 z-10 bg-linear-to-t to-transparent" />

			<div className="bg-background/20 pointer-events-none absolute inset-0 z-20 flex items-center justify-center opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100">
				<Link
					to="/player/$id"
					params={{ id: item.mediaFileId }}
					preloadDelay={250}
					aria-label={m.components_cw_resume_named({ title: item.metadata.title })}
					className="bg-primary text-primary-foreground focus-visible:ring-ring pointer-events-auto flex size-14 items-center justify-center rounded-full shadow-2xl transition-transform duration-200 group-hover:scale-105 focus-visible:ring-2 focus-visible:outline-none"
				>
					<Play className="ml-0.5 size-6 fill-current" aria-hidden="true" />
				</Link>
			</div>

			{/* Glass chip: readable over any backdrop (the scrim only darkens the bottom). */}
			<div className="pointer-events-none absolute top-3 right-3 z-20 flex items-center gap-1.5">
				{item.pinned && (
					<Badge
						weight="bold"
						variant="glass"
						aria-label={m.components_cw_pinned_named({ title: item.metadata.title })}
						title={pinnedLabel}
					>
						<Pin className="text-primary" aria-hidden="true" />
						<span>{pinnedLabel}</span>
					</Badge>
				)}
				<Badge weight="bold" variant="glass">
					{episodeBadgeLabel}
				</Badge>
			</div>

			<div className="pointer-events-none absolute inset-x-4 bottom-4 z-20 space-y-2">
				<p className="text-foreground line-clamp-1 text-lg font-bold tracking-tight md:text-xl">{item.metadata.title}</p>

				<Progress
					value={item.progressPercent}
					aria-label={m.components_watch_progress_aria({ percent: item.progressPercent })}
					className="gap-1.5"
				>
					<div className="text-muted-foreground flex justify-between gap-1 text-xs font-medium">
						<span>{item.progressPercent === 0 && isEpisode ? m.player_next_episode() : m.common_progress()}</span>
						<span className="text-primary font-bold">{m.common_percent_value({ value: item.progressPercent })}</span>
					</div>
				</Progress>
			</div>
		</div>
	);
}

function CardActions({
	item,
	isBusy,
	showPin,
	showMarkWatched,
	showDismiss,
	showRestore,
	showRemoveProgress,
	isMarkingWatched,
	isPinning,
	isRestoring,
	isDismissing,
	handlers,
}: CardActionState) {
	const PinIcon = item.pinned ? PinOff : Pin;
	const quickActionClass = "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100";

	// Same set and order as the context menu: resume and details first, then the state actions.
	return (
		<div className="absolute top-3 left-3 z-30 flex items-center gap-1.5">
			<Button
				tone="muted"
				shape="pill"
				variant="outline"
				size="icon"
				nativeButton={false}
				render={<Link to="/player/$id" params={{ id: item.mediaFileId }} preloadDelay={250} />}
				className={quickActionClass}
				aria-label={m.components_cw_resume_named({ title: item.metadata.title })}
				title={m.components_resume_playback()}
			>
				<Play className="size-4" aria-hidden="true" />
			</Button>

			<Button
				tone="muted"
				shape="pill"
				variant="outline"
				size="icon"
				nativeButton={false}
				render={<Link to="/details/$id" params={{ id: item.metadata.id }} preloadDelay={250} />}
				className={quickActionClass}
				aria-label={m.components_cw_show_metadata_named({ title: item.metadata.title })}
				title={m.components_cw_show_metadata()}
			>
				<Info className="size-4" aria-hidden="true" />
			</Button>

			{showPin && (
				<Button
					tone="muted"
					shape="pill"
					type="button"
					variant="outline"
					size="icon"
					className={quickActionClass}
					disabled={isBusy}
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						handlers.togglePin();
					}}
					aria-label={
						item.pinned
							? m.components_cw_unpin_named({ title: item.metadata.title })
							: m.components_cw_pin_named({ title: item.metadata.title })
					}
					title={item.pinned ? m.components_cw_unpin() : m.components_cw_pin()}
				>
					{isPinning ? <Spinner size="default" /> : <PinIcon className="size-4" />}
				</Button>
			)}

			{showMarkWatched && (
				<Button
					tone="muted"
					shape="pill"
					type="button"
					variant="outline"
					size="icon"
					className={quickActionClass}
					disabled={isBusy}
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						handlers.markWatched();
					}}
					aria-label={m.components_mark_watched_named({ title: item.metadata.title })}
					title={m.components_mark_watched()}
				>
					{isMarkingWatched ? <Spinner size="default" /> : <Check className="size-4" />}
				</Button>
			)}

			{showDismiss && (
				<Button
					tone="muted"
					shape="pill"
					type="button"
					variant="outline"
					size="icon"
					className={quickActionClass}
					disabled={isBusy}
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						handlers.dismiss();
					}}
					aria-label={m.components_cw_dismiss_named({ title: item.metadata.title })}
					title={m.components_cw_dismiss()}
				>
					{isDismissing ? <Spinner size="default" /> : <EyeOff className="size-4" />}
				</Button>
			)}

			{showRestore && (
				<Button
					tone="muted"
					shape="pill"
					type="button"
					variant="outline"
					size="icon"
					className={quickActionClass}
					disabled={isBusy}
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						handlers.restore();
					}}
					aria-label={m.components_cw_restore_named({ title: item.metadata.title })}
					title={m.components_cw_restore()}
				>
					{isRestoring ? <Spinner size="default" /> : <Undo2 className="size-4" />}
				</Button>
			)}

			{showRemoveProgress && (
				<ConfirmAction
					trigger={
						<Button
							tone="muted"
							shape="pill"
							type="button"
							variant="outline"
							size="icon"
							className={quickActionClass}
							disabled={isBusy}
							aria-label={m.components_cw_remove_progress_named({ title: item.metadata.title })}
							title={m.components_cw_remove_progress()}
						>
							<Trash2 className="size-4" />
						</Button>
					}
					title={m.components_cw_remove_progress_confirm()}
					description={m.components_cw_clear_progress_warning()}
					confirmLabel={m.components_cw_remove_progress()}
					onConfirm={handlers.reset}
				/>
			)}
		</div>
	);
}

function CardContextMenu({
	item,
	isBusy,
	showPin,
	showMarkWatched,
	showDismiss,
	showRestore,
	showRemoveProgress,
	handlers,
}: CardActionState) {
	// Same classes and patterns as the MetadataCard context menu
	return (
		<ContextMenuContent className="w-64">
			<ContextMenuGroup>
				<ContextMenuLabel className="truncate">{item.metadata.title}</ContextMenuLabel>
			</ContextMenuGroup>
			<ContextMenuSeparator />
			<ContextMenuGroup>
				<ContextMenuItem render={<Link to="/player/$id" params={{ id: item.mediaFileId }} preloadDelay={250} />} className="cursor-pointer">
					<Play className="fill-primary/20 text-primary size-4" />
					<span>{m.components_resume_playback()}</span>
				</ContextMenuItem>
				<ContextMenuItem
					render={<Link to="/details/$id" params={{ id: item.metadata.id }} preloadDelay={250} />}
					className="cursor-pointer"
				>
					<Info className="text-muted-foreground size-4" />
					<span>{m.components_cw_show_metadata()}</span>
				</ContextMenuItem>
			</ContextMenuGroup>
			<ContextMenuSeparator />
			<ContextMenuGroup>
				{showPin && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.togglePin} className="cursor-pointer">
						{item.pinned ? <PinOff className="text-muted-foreground size-4" /> : <Pin className="text-muted-foreground size-4" />}
						<span>{item.pinned ? m.components_cw_unpin() : m.components_cw_pin()}</span>
					</ContextMenuItem>
				)}
				{showMarkWatched && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.markWatched} className="cursor-pointer">
						<Check className="text-muted-foreground size-4" />
						<span>{m.components_mark_watched()}</span>
					</ContextMenuItem>
				)}
				{showDismiss && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.dismiss} className="cursor-pointer">
						<EyeOff className="text-muted-foreground size-4" />
						<span>{m.components_cw_dismiss()}</span>
					</ContextMenuItem>
				)}
				{showRestore && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.restore} className="cursor-pointer">
						<Undo2 className="text-muted-foreground size-4" />
						<span>{m.components_cw_restore()}</span>
					</ContextMenuItem>
				)}
				{showRemoveProgress && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.requestReset} className="cursor-pointer">
						<Trash2 className="text-muted-foreground size-4" />
						<span>{m.components_cw_remove_progress()}</span>
					</ContextMenuItem>
				)}
			</ContextMenuGroup>
		</ContextMenuContent>
	);
}

export function ContinueWatchingCard({
	item,
	isResetting,
	onReset,
	isDismissing,
	onDismiss,
	isRestoring,
	onRestore,
	isMarkingWatched,
	onMarkWatched,
	isPinning,
	onTogglePin,
}: {
	item: ContinueWatchingItem;
	/** Paused cards only: removes the title's progress, so it leaves the paused list too. */
	isResetting?: boolean;
	onReset?: (mediaFileId: string) => void;
	/** Visible cards only: soft removal that keeps progress and moves the title to the paused list. */
	isDismissing?: boolean;
	onDismiss?: (item: ContinueWatchingItem) => void;
	/** Paused cards only: brings the title back to Continue watching. */
	isRestoring?: boolean;
	onRestore?: (item: ContinueWatchingItem) => void;
	isMarkingWatched?: boolean;
	onMarkWatched?: (item: ContinueWatchingItem) => void;
	isPinning?: boolean;
	onTogglePin?: (item: ContinueWatchingItem) => void;
}) {
	const isBusy = isCardBusy({ isResetting, isMarkingWatched, isDismissing, isRestoring, isPinning });
	const showRestore = onRestore !== undefined;
	const showDismiss = onDismiss !== undefined && !showRestore;
	const showRemoveProgress = onReset !== undefined && showRestore;
	const showPin = onTogglePin !== undefined;
	const showMarkWatched = onMarkWatched !== undefined;
	// The confirm dialog lives outside the context menu popup: selecting the item closes the menu and would unmount it.
	const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
	const handlers = {
		reset: () => onReset?.(item.mediaFileId),
		requestReset: () => setIsResetConfirmOpen(true),
		markWatched: () => onMarkWatched?.(item),
		dismiss: () => onDismiss?.(item),
		restore: () => onRestore?.(item),
		togglePin: () => onTogglePin?.(item),
	};
	const actionState: CardActionState = {
		item,
		isBusy,
		showPin,
		showMarkWatched,
		showDismiss,
		showRestore,
		showRemoveProgress,
		isMarkingWatched,
		isPinning,
		isRestoring,
		isDismissing,
		handlers,
	};

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger className="group relative block w-full">
					{/* CONTAINER - consistent with MetadataCard: rounded-xl tile, hover frame drawn inside it (see .cinema-poster) */}
					<div className="cinema-poster">
						<CardPreview item={item} />
						<CardActions {...actionState} />
					</div>
				</ContextMenuTrigger>

				<CardContextMenu {...actionState} />
			</ContextMenu>
			{showRemoveProgress && (
				<ConfirmAction
					open={isResetConfirmOpen}
					onOpenChange={setIsResetConfirmOpen}
					title={m.components_cw_remove_progress_confirm()}
					description={m.components_cw_clear_progress_warning()}
					confirmLabel={m.components_cw_remove_progress()}
					onConfirm={handlers.reset}
				/>
			)}
		</>
	);
}
