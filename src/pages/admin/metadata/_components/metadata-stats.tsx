import { AlertTriangle, Clapperboard, Film, Tv } from "lucide-react";

import { m } from "@/paraglide/messages";

import { AdminStatCard } from "../../admin-ui";

export function MetadataStats({
	stats,
	total,
}: {
	stats?: {
		totalCount: number;
		moviesCount: number;
		tvShowsCount: number;
		lowConfidenceCount: number;
	};
	total: number | null;
}) {
	const totalCount = stats?.totalCount ?? total ?? 0;
	const movies = stats?.moviesCount ?? 0;
	const shows = stats?.tvShowsCount ?? 0;
	const lowConfidence = stats?.lowConfidenceCount ?? 0;

	return (
		<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
			<AdminStatCard label={m.admin_metadata_all_items()} value={totalCount} icon={Film} tone="default" />
			<AdminStatCard label={m.admin_libraries_type_movies()} value={movies} icon={Clapperboard} tone="success" />
			<AdminStatCard label={m.common_series_word()} value={shows} icon={Tv} tone="default" />
			<AdminStatCard
				label={m.admin_metadata_low_match()}
				value={lowConfidence}
				description={m.admin_metadata_need_verification()}
				icon={AlertTriangle}
				tone={lowConfidence > 0 ? "warning" : "default"}
			/>
		</div>
	);
}
