import type { LucideIcon } from "lucide-react";
import { Bookmark, Check, Copy, ExternalLink, Eye, EyeOff, ImageDown, Info, Pencil, Play, RefreshCw, Search } from "lucide-react";

import { m } from "@/paraglide/messages";

export interface MetadataCardMenuState {
	title: string;
	metadataId: string;
	mediaFileId?: string;
	isOnWatchlist?: boolean;
	isWatchlistPending?: boolean;
	isMarkingWatched?: boolean;
	/** A metadata refresh for this title is already running; the menu item stays disabled until it settles. */
	isRefreshingMetadata?: boolean;
	/** An artwork refresh for this title is already running; the menu item stays disabled until it settles. */
	isRefreshingImages?: boolean;
	/** Watch status of the title: a watched title offers "Mark as unwatched" instead. */
	isWatched?: boolean;
	/** Server permissions from the viewer; a card has no per-item actions. */
	canEdit?: boolean;
	canRefresh?: boolean;
	/** Only movies can be added to a playlist. */
	canAddToPlaylist?: boolean;
	onAddToWatchlist: () => void;
	onMarkWatched?: () => void;
	onMarkUnwatched?: () => void;
	onCopyLink: () => void;
	onCopyId: () => void;
	onOpenFileDetails: () => void;
	onOpenIdentify: () => void;
	onRefreshMetadata: () => void;
	onRefreshImages: () => void;
	/** Intent warmers fired on menu-item hover/focus (chunk prefetch, no UI change). */
	onWarmIdentify?: () => void;
	onWarmRefresh?: () => void;
}

export interface MetadataCardMenuItem {
	id: string;
	icon: LucideIcon;
	iconClassName?: string;
	label: string;
	disabled?: boolean;
	stopPropagation?: boolean;
	action?: () => void;
	/** Fired on hover/focus before any click (intent warm); rendering unchanged. */
	warm?: () => void;
	link?: { to: "/player/$id" | "/details/$id" | "/admin/metadata/$id"; id: string; newTab?: boolean };
	showShortcut?: boolean;
	admin?: boolean;
}

function watchlistLabel(state: MetadataCardMenuState): string {
	if (state.isWatchlistPending === true) return m.components_watchlist_pending();

	if (state.isOnWatchlist === true) return m.components_remove_from_list();

	return m.components_add_to_list();
}

export function buildMetadataCardMenuItems(state: MetadataCardMenuState): MetadataCardMenuItem[] {
	const items: MetadataCardMenuItem[] = [];
	const { mediaFileId } = state;

	if (mediaFileId !== undefined) {
		items.push({
			id: "play",
			icon: Play,
			iconClassName: "fill-primary/20 text-primary",
			label: m.components_metadata_card_play(),
			link: { to: "/player/$id", id: mediaFileId },
		});
	}

	items.push(
		{
			id: "details",
			icon: Eye,
			iconClassName: "text-muted-foreground",
			label: m.common_details(),
			link: { to: "/details/$id", id: state.metadataId },
			showShortcut: true,
		},
		{
			id: "details-new-tab",
			icon: ExternalLink,
			iconClassName: "text-muted-foreground",
			label: m.components_open_in_new_tab(),
			link: { to: "/details/$id", id: state.metadataId, newTab: true },
		},
		{
			id: "watchlist",
			icon: Bookmark,
			iconClassName: state.isOnWatchlist === true ? "fill-current text-primary" : "text-muted-foreground",
			label: watchlistLabel(state),
			disabled: state.isWatchlistPending === true,
			action: state.onAddToWatchlist,
		},
	);

	if (state.isWatched === true && state.onMarkUnwatched) {
		items.push({
			id: "mark-unwatched",
			icon: EyeOff,
			iconClassName: "text-muted-foreground",
			label: state.isMarkingWatched === true ? m.components_watchlist_pending() : m.components_mark_unwatched(),
			disabled: state.isMarkingWatched === true,
			action: state.onMarkUnwatched,
		});
	} else if (state.onMarkWatched) {
		items.push({
			id: "mark-watched",
			icon: Check,
			iconClassName: "text-muted-foreground",
			label: state.isMarkingWatched === true ? m.components_watchlist_pending() : m.components_mark_watched(),
			disabled: state.isMarkingWatched === true,
			action: state.onMarkWatched,
		});
	}

	items.push({
		id: "copy-link",
		icon: Copy,
		iconClassName: "text-muted-foreground",
		label: m.common_copy_link(),
		action: state.onCopyLink,
	});

	items.push({
		id: "file-info",
		icon: Info,
		iconClassName: "text-muted-foreground",
		label: m.components_file_info(),
		stopPropagation: true,
		action: state.onOpenFileDetails,
	});

	if (state.canEdit === true || state.canRefresh === true) {
		const managementItems: MetadataCardMenuItem[] = [];

		if (state.canEdit === true) {
			managementItems.push({
				id: "edit",
				icon: Pencil,
				iconClassName: "text-primary",
				label: m.components_edit_section(),
				admin: true,
				link: { to: "/admin/metadata/$id", id: state.metadataId },
			});
		}
		if (state.canRefresh === true) {
			managementItems.push(
				{
					id: "refresh-metadata",
					icon: RefreshCw,
					iconClassName: "text-primary",
					label: m.components_metadata_card_refresh_metadata(),
					disabled: state.isRefreshingMetadata === true ? true : undefined,
					stopPropagation: true,
					admin: true,
					action: state.onRefreshMetadata,
					warm: state.onWarmRefresh,
				},
				{
					id: "refresh-images",
					icon: ImageDown,
					iconClassName: "text-primary",
					label: m.components_metadata_card_force_artwork(),
					disabled: state.isRefreshingImages === true,
					stopPropagation: true,
					admin: true,
					action: state.onRefreshImages,
					warm: state.onWarmRefresh,
				},
			);
		}
		if (state.canEdit === true) {
			managementItems.push(
				{
					id: "identify",
					icon: Search,
					iconClassName: "text-primary",
					label: m.components_metadata_card_change_match(),
					stopPropagation: true,
					admin: true,
					action: state.onOpenIdentify,
					warm: state.onWarmIdentify,
				},
				{
					id: "copy-id",
					icon: Copy,
					iconClassName: "text-muted-foreground",
					label: m.common_copy_id(),
					admin: true,
					action: state.onCopyId,
				},
			);
		}

		items.push(...managementItems);
	}

	return items;
}
