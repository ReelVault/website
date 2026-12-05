import { Link } from "@tanstack/react-router";
import { Check, EyeOff, Info, Pin, PinOff, Play, RotateCcw, Undo2 } from "lucide-react";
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
	showRestore: boolean;
	showDismiss: boolean;
	showMarkReset: boolean;
	showMarkInMenu: boolean;
	showResetInMenu: boolean;
	isMarkingWatched?: boolean;
	isPinning?: boolean;
	isRestoring?: boolean;
	isDismissing?: boolean;
	handlers: {
		reset: () => void;
		/** Opens the reset confirmation for the menu item; the button path confirms through its own trigger. */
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

	return (
		<Link to="/player/$id" params={{ id: item.mediaFileId }} className="relative block aspect-video cursor-pointer overflow-hidden">
			<ApiImage
				fileId={item.backdropId}
				cacheKey={item.backdropUpdatedAt}
				alt={item.metadata.title}
				fill
				sizes="(max-width: 640px) 85vw, (max-width: 1024px) 50vw, 20vw"
				zoom
			/>

			<div className="from-background via-background/40 absolute inset-0 z-10 bg-linear-to-t to-transparent" />

			<div className="bg-background/20 absolute inset-0 z-20 flex items-center justify-center opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100">
				<div
					className="bg-primary text-primary-foreground flex size-14 items-center justify-center rounded-full shadow-2xl transition-transform duration-200 group-hover:scale-105"
					aria-hidden="true"
				>
					<Play className="ml-0.5 size-6 fill-current" aria-hidden="true" />
				</div>
			</div>

			{/* Glass chip: readable over any backdrop (the scrim only darkens the bottom). */}
			<div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
				{item.pinned && (
					<Badge
						weight="bold"
						variant="glass"
						aria-label={m.components_cw_pinned_named({ title: item.metadata.title })}
						title={m.components_cw_pinned()}
					>
						<Pin className="text-primary" aria-hidden="true" />
						<span>{m.components_cw_pinned()}</span>
					</Badge>
				)}
				<Badge weight="bold" variant="glass">
					{episodeBadgeLabel}
				</Badge>
			</div>

			<div className="absolute inset-x-4 bottom-4 z-20 space-y-2">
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
		</Link>
	);
}

function CardActions({
	item,
	isBusy,
	showPin,
	showRestore,
	showDismiss,
	showMarkReset,
	isMarkingWatched,
	isPinning,
	isRestoring,
	isDismissing,
	handlers,
}: CardActionState) {
	const PinIcon = item.pinned ? PinOff : Pin;

	// Action buttons: mark as watched and reset - round, consistent with MetadataCard actions
	return (
		<div className="absolute top-3 left-3 z-30 flex items-center gap-1.5">
			{showMarkReset && (
				<>
					<Button
						tone="muted"
						shape="pill"
						type="button"
						variant="outline"
						size="icon"
						className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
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

					<ConfirmAction
						trigger={
							<Button
								tone="muted"
								shape="pill"
								type="button"
								variant="outline"
								size="icon"
								className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
								disabled={isBusy}
								aria-label={m.components_cw_reset_progress_named({ title: item.metadata.title })}
								title={m.components_cw_reset_progress()}
							>
								<RotateCcw className="size-4" />
							</Button>
						}
						title={m.components_cw_reset_progress_confirm()}
						description={m.components_cw_clear_progress_warning()}
						confirmLabel={m.components_cw_reset_progress_button()}
						onConfirm={handlers.reset}
					/>
				</>
			)}

			{showPin && (
				<Button
					tone="muted"
					shape="pill"
					type="button"
					variant="outline"
					size="icon"
					className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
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

			{showRestore && (
				<Button
					tone="muted"
					shape="pill"
					type="button"
					variant="outline"
					size="icon"
					className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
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
			{showDismiss && (
				<Button
					tone="muted"
					shape="pill"
					type="button"
					variant="outline"
					size="icon"
					className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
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
		</div>
	);
}

function CardContextMenu({ item, isBusy, showPin, showRestore, showDismiss, showMarkInMenu, showResetInMenu, handlers }: CardActionState) {
	// MENU KONTEKSTOWE - te same klasy/wzorce co w MetadataCard
	return (
		<ContextMenuContent className="w-64">
			<ContextMenuGroup>
				<ContextMenuLabel className="truncate">{item.metadata.title}</ContextMenuLabel>
			</ContextMenuGroup>
			<ContextMenuSeparator />
			<ContextMenuGroup>
				<ContextMenuItem render={<Link to="/player/$id" params={{ id: item.mediaFileId }} />} className="cursor-pointer">
					<Play className="fill-primary/20 text-primary size-4" />
					<span>{item.progressPercent === 0 ? m.components_episode_play() : m.components_resume_playback()}</span>
				</ContextMenuItem>
				<ContextMenuItem render={<Link to="/details/$id" params={{ id: item.metadata.id }} />} className="cursor-pointer">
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
				{showMarkInMenu && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.markWatched} className="cursor-pointer">
						<Check className="text-muted-foreground size-4" />
						<span>{m.components_mark_watched()}</span>
					</ContextMenuItem>
				)}
				{showRestore && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.restore} className="cursor-pointer">
						<Undo2 className="text-muted-foreground size-4" />
						<span>{m.components_cw_restore()}</span>
					</ContextMenuItem>
				)}
				{showDismiss && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.dismiss} className="cursor-pointer">
						<EyeOff className="text-muted-foreground size-4" />
						<span>{m.components_cw_dismiss()}</span>
					</ContextMenuItem>
				)}
				{showResetInMenu && (
					<ContextMenuItem disabled={isBusy} onClick={handlers.requestReset} className="cursor-pointer">
						<RotateCcw className="text-muted-foreground size-4" />
						<span>{m.components_cw_reset_progress_button()}</span>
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
	isResetting?: boolean;
	onReset?: (mediaFileId: string) => void;
	isDismissing?: boolean;
	onDismiss?: (item: ContinueWatchingItem) => void;
	/** Paused cards get restore instead of the row actions; the row cards keep the original actions. */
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
	const showPin = onTogglePin !== undefined;
	const showMarkReset = onMarkWatched !== undefined && onReset !== undefined && !showRestore;
	const showMarkInMenu = onMarkWatched !== undefined && !showRestore;
	const showResetInMenu = onReset !== undefined && !showRestore;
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
		showRestore,
		showDismiss,
		showMarkReset,
		showMarkInMenu,
		showResetInMenu,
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
			{showResetInMenu && (
				<ConfirmAction
					open={isResetConfirmOpen}
					onOpenChange={setIsResetConfirmOpen}
					title={m.components_cw_reset_progress_confirm()}
					description={m.components_cw_clear_progress_warning()}
					confirmLabel={m.components_cw_reset_progress_button()}
					onConfirm={handlers.reset}
				/>
			)}
		</>
	);
}
