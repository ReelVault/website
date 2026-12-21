import type { LibraryType } from "@reelvault/sdk";
import type { LucideIcon } from "lucide-react";
import { Compass, Film, HardDrive, Layers3, LayoutDashboard, ListMusic, ListVideo, Tv } from "lucide-react";

import { m } from "@/paraglide/messages";
import type { OptionalPageId } from "@/utils/hidden-pages";

export interface NavbarLinkItem {
	label: string;
	href: string;
	icon: LucideIcon;
	pluginId?: string;
	/** Optional page a profile may hide from the menus; pages without one are always shown. */
	pageId?: OptionalPageId;
	/** Id from the server's `navigation.user` list; unmapped pages stay visible. */
	routeId?: string;
	/** Catalog entries list their libraries of this type in a hover menu (desktop) and the mobile sheet. */
	libraryType?: LibraryType;
}

/** Active-entry styling shared by every navbar surface (top row, bottom bar, mobile sheet). */
export const NAVBAR_ACTIVE_CLASS = "bg-primary/10 text-primary";

export const NAVBAR_LINKS: NavbarLinkItem[] = [
	{
		get label() {
			return m.navbar_dashboard();
		},
		href: "/dashboard",
		icon: LayoutDashboard,
		routeId: "home",
	},
	{
		get label() {
			return m.navbar_movies();
		},
		href: "/movies",
		icon: Film,
		routeId: "library",
		libraryType: "movies",
	},
	{
		get label() {
			return m.navbar_series();
		},
		href: "/series",
		icon: Tv,
		routeId: "library",
		libraryType: "tv_shows",
	},
	{
		get label() {
			return m.navbar_local_videos();
		},
		href: "/local-videos",
		icon: HardDrive,
		routeId: "library",
		libraryType: "local_videos",
	},
	{
		get label() {
			return m.navbar_collections();
		},
		href: "/collections",
		icon: Layers3,
		pageId: "collections",
		routeId: "collections",
	},
	{
		get label() {
			return m.components_navbar_watchlist_link();
		},
		href: "/watchlist",
		icon: ListVideo,
		routeId: "watchlist",
	},
	{
		get label() {
			return m.navbar_playlists();
		},
		href: "/playlists",
		icon: ListMusic,
		routeId: "playlists",
	},
	{
		get label() {
			return m.navbar_discovery();
		},
		href: "/discovery",
		icon: Compass,
		pageId: "discovery",
		routeId: "search",
	},
];

export const PRIMARY_MOBILE_LINK_COUNT = 4;
