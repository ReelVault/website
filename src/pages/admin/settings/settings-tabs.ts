import type { SystemSettingItemView, SystemSettingsGrouped } from "@reelvault/sdk";
import {
	Activity,
	Bell,
	Bookmark,
	Clapperboard,
	Cpu,
	Download,
	FolderSearch,
	Globe,
	Image as ImageIcon,
	type LucideIcon,
	Sliders,
	Tv,
	UserCheck,
} from "lucide-react";

import { m } from "@/paraglide/messages";

/** Compact pills in the mobile scroll row, comfortable full-width rows in the desktop nav column. */
export const SETTINGS_TABS = [
	"announcement",
	"resources",
	"workers",
	"streaming",
	"scanning",
	"images",
	"markers",
	"trickplay",
	"playback_defaults",
	"downloads",
	"network",
	"notifications",
	"system",
] as const;
export const DEFAULT_SETTINGS_TAB = "resources";

export interface SettingsTabDescriptor {
	value: (typeof SETTINGS_TABS)[number];
	icon: LucideIcon;
	label: string;
	title: string;
	description: string;
	items: SystemSettingItemView[];
	isNotifications?: boolean;
}

export function buildSettingsTabs(settings: SystemSettingsGrouped | undefined): SettingsTabDescriptor[] {
	const notificationItems = settings?.system.filter((item) => item.key.startsWith("notifications.")) ?? [];
	const systemItems = settings?.system.filter((item) => !item.key.startsWith("notifications.")) ?? [];

	return [
		{
			value: "resources",
			icon: Cpu,
			label: m.admin_settings_cpu_section(),
			title: m.admin_settings_smart_resources(),
			description: m.admin_settings_cpu_profile_description(),
			items: settings?.resources ?? [],
		},
		{
			value: "workers",
			icon: Activity,
			label: m.admin_settings_tab_workers(),
			title: m.admin_settings_background_queues(),
			description: m.admin_settings_scheduler_description(),
			items: settings?.workers ?? [],
		},
		{
			value: "streaming",
			icon: Tv,
			label: m.admin_settings_tab_streaming(),
			title: m.admin_settings_streaming_hwaccel(),
			description: m.admin_settings_transcoding_engine_description(),
			items: settings?.streaming ?? [],
		},
		{
			value: "scanning",
			icon: FolderSearch,
			label: m.admin_settings_tab_scanning(),
			title: m.admin_settings_scanning_formats(),
			description: m.admin_settings_indexing_description(),
			items: settings?.scanning ?? [],
		},
		{
			value: "images",
			icon: ImageIcon,
			label: m.admin_settings_tab_images(),
			title: m.admin_settings_images_section(),
			description: m.admin_settings_webp_description(),
			items: settings?.images ?? [],
		},
		{
			value: "markers",
			icon: Bookmark,
			label: m.admin_settings_tab_markers(),
			title: m.admin_settings_markers_section(),
			description: m.admin_settings_markers_description(),
			items: settings?.markers ?? [],
		},
		{
			value: "trickplay",
			icon: Clapperboard,
			label: m.admin_settings_tab_trickplay(),
			title: m.admin_settings_trickplay_section(),
			description: m.admin_settings_trickplay_description(),
			items: settings?.trickplay ?? [],
		},
		{
			value: "playback_defaults",
			icon: UserCheck,
			label: m.admin_settings_tab_player(),
			title: m.admin_settings_default_player_prefs(),
			description: m.admin_settings_new_profile_defaults(),
			items: settings?.playback_defaults ?? [],
		},
		{
			value: "downloads",
			icon: Download,
			label: m.admin_settings_tab_downloads(),
			title: m.admin_settings_downloads_section(),
			description: m.admin_settings_downloads_description(),
			items: settings?.downloads ?? [],
		},
		{
			value: "network",
			icon: Globe,
			label: m.admin_settings_network(),
			title: m.admin_settings_network_section(),
			description: m.admin_settings_domains_description(),
			items: settings?.network ?? [],
		},
		...(notificationItems.length > 0
			? [
					{
						value: "notifications" as const,
						icon: Bell,
						label: m.admin_settings_notifications_tab(),
						title: m.admin_settings_notifications_heading(),
						description: m.admin_settings_notifications_description(),
						items: notificationItems,
						isNotifications: true,
					},
				]
			: []),
		{
			value: "system",
			icon: Sliders,
			label: m.admin_settings_tab_system(),
			title: m.admin_settings_advanced_section(),
			description: m.admin_settings_cache_description(),
			items: systemItems,
		},
	];
}
