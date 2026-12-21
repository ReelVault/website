import { Film, HardDrive, type LucideIcon, Smartphone, Tv } from "lucide-react";

import type { DownloadQuality } from "@/client/hooks/use-downloads";
import { m } from "@/paraglide/messages";

export const PROFILES: Array<{
	id: DownloadQuality;
	label: string;
	resolution: string;
	description: string;
	icon: LucideIcon;
	recommended?: boolean;
}> = [
	{
		id: "720p-mobile",
		label: "720p Mobile HD",
		resolution: "1280x720 • ~2.5 Mbps",
		get description() {
			return m.components_offline_mobile_optimized_note();
		},
		icon: Smartphone,
		recommended: true,
	},
	{
		id: "1080p-high",
		label: "1080p Full HD",
		resolution: "1920x1080 • ~6.0 Mbps",
		get description() {
			return m.components_offline_high_quality_note();
		},
		icon: Tv,
	},
	{
		id: "480p-low",
		get label() {
			return m.components_offline_480p_saver();
		},
		resolution: "854x480 • ~1.2 Mbps",
		get description() {
			return m.components_offline_smallest_note();
		},
		icon: HardDrive,
	},
	{
		id: "original",
		get label() {
			return m.components_offline_original_faststart();
		},
		get resolution() {
			return m.components_offline_direct_copy_note();
		},
		get description() {
			return m.components_offline_original_quality_note();
		},
		icon: Film,
	},
];
