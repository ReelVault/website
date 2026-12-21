import { Check } from "lucide-react";

import { m } from "@/paraglide/messages";

import type { SeasonWatchedProgress } from "./details-episode-utils";

/** Compact watched/total marker, with a check once every episode's file is watched. */
export function SeasonWatchedStatus({ progress, ariaLabel }: { progress: SeasonWatchedProgress; ariaLabel?: string }) {
	const a11yProps = ariaLabel === undefined ? {} : { role: "img", "aria-label": ariaLabel };

	return (
		<span className="inline-flex items-center gap-1 text-xs tabular-nums" {...a11yProps}>
			{progress.complete && <Check className="text-success size-3.5" aria-hidden="true" />}
			{m.web_season_progress({ watched: progress.watched, total: progress.total })}
		</span>
	);
}
