import type { LucideIcon } from "lucide-react";
import { Bell, Clock3, Download, Monitor, MonitorSmartphone, Settings2, ShieldCheck, Sparkles, UserRound } from "lucide-react";

import { m } from "@/paraglide/messages";
import type { OptionalPageId } from "@/utils/hidden-pages";

export interface UserNavItem {
	label: string;
	href: string;
	icon: LucideIcon;
	pageId?: OptionalPageId;
	/** Id from the server's `navigation.user` list; unmapped pages stay visible. */
	routeId?: string;
}

/** A nav entry stays active on its sub-pages too (e.g. `/settings/playback` keeps "Settings" highlighted). */
export function isUserNavItemActive(pathname: string, href: string): boolean {
	return pathname === href || pathname.startsWith(`${href}/`);
}

export const USER_NAV_ITEMS: UserNavItem[] = [
	{
		get label() {
			return m.navbar_my_reelvault();
		},
		href: "/my",
		icon: UserRound,
		routeId: "my",
	},
	{
		get label() {
			return m.user_sidebar_history();
		},
		href: "/history",
		icon: Clock3,
		routeId: "history",
	},
	{
		get label() {
			return m.user_downloads_heading();
		},
		href: "/downloads",
		icon: Download,
		routeId: "downloads",
	},
	{
		get label() {
			return m.user_sidebar_insights();
		},
		href: "/insights",
		icon: Sparkles,
		pageId: "insights",
	},
	{
		get label() {
			return m.auth_devices();
		},
		href: "/devices",
		icon: Monitor,
		pageId: "devices",
	},
	{
		get label() {
			return m.user_sidebar_notifications();
		},
		href: "/notifications",
		icon: Bell,
	},
	{
		get label() {
			return m.user_remote_pilot_link();
		},
		href: "/remote",
		icon: MonitorSmartphone,
		pageId: "remote",
		routeId: "remote",
	},
	{
		get label() {
			return m.user_security();
		},
		href: "/security",
		icon: ShieldCheck,
	},
	{
		get label() {
			return m.user_sidebar_settings();
		},
		href: "/settings",
		icon: Settings2,
		routeId: "settings",
	},
];
