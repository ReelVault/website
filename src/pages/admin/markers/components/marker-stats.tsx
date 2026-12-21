import { Bookmark, Clock, Film } from "lucide-react";

import { m } from "@/paraglide/messages";

import { AdminStatCard } from "../../admin-ui";

interface MarkerStatsProps {
	stats: {
		intros: number;
		credits: number;
		highlights: number;
		fromPlugins: number;
	};
}

export function MarkerStats({ stats }: MarkerStatsProps) {
	return (
		<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
			<AdminStatCard label={m.admin_markers_intros()} value={stats.intros} icon={Bookmark} tone="warning" />
			<AdminStatCard label={m.plugins_markers_credits_word()} value={stats.credits} icon={Film} tone="default" />
			<AdminStatCard label={m.admin_markers_highlights_label()} value={stats.highlights} icon={Clock} tone="destructive" />
			<AdminStatCard label={m.admin_markers_from_plugins()} value={stats.fromPlugins} icon={Bookmark} tone="success" />
		</div>
	);
}
