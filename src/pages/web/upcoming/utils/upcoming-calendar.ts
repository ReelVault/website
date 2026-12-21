import type { DiscoverCard } from "@reelvault/sdk/client";

import { m } from "@/paraglide/messages";
import { getDateTimeFormatter, internFormatterOptions } from "@/utils/format-utils";

export interface UpcomingDayGroup {
	/** `YYYY-MM-DD`, or an empty string for cards without an air date. */
	day: string;
	items: DiscoverCard[];
}

/** Groups consecutive days in the order the server returned them; no client-side sort. */
export function groupUpcomingByDay(items: readonly DiscoverCard[]): UpcomingDayGroup[] {
	const groups: UpcomingDayGroup[] = [];
	const byDay = new Map<string, UpcomingDayGroup>();

	for (const item of items) {
		const day = item.airDate?.slice(0, 10) ?? "";
		let group = byDay.get(day);
		if (!group) {
			group = { day, items: [] };
			byDay.set(day, group);
			groups.push(group);
		}
		group.items.push(item);
	}

	return groups;
}

const UPCOMING_DAY_OPTIONS: Intl.DateTimeFormatOptions = internFormatterOptions({
	weekday: "long",
	month: "long",
	day: "numeric",
	year: "numeric",
	timeZone: "UTC",
});

/** UTC formatting keeps a `YYYY-MM-DD` air date on the day the server meant. */
export function formatUpcomingDay(day: string): string {
	if (day === "") return m.web_upcoming_unknown_date();

	return getDateTimeFormatter(UPCOMING_DAY_OPTIONS).format(new Date(`${day}T00:00:00.000Z`));
}

/** Cards without a season/episode pair are movies or specials and show no SxxEyy badge. */
export function cardEpisodeLabel(card: DiscoverCard): string | undefined {
	if (card.type !== "episode" || card.seasonNumber === null || card.episodeNumber === null) return undefined;

	return m.web_upcoming_episode_label({ season: card.seasonNumber, episode: card.episodeNumber });
}
