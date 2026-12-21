import { m } from "@/paraglide/messages";

import type { SeasonWatchedProgress } from "./details-episode-utils";

/** Full accessible name for a season button or heading status. */
export function seasonWatchedAriaLabel(seasonName: string, progress: SeasonWatchedProgress): string {
	const label = String(m.web_season_watched_aria({ season: seasonName, watched: progress.watched, total: progress.total }));

	return progress.complete ? `${label}. ${String(m.web_season_fully_watched())}` : label;
}
