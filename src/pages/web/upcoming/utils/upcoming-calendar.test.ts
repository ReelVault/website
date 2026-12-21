import { describe, expect, test } from "bun:test";

import type { DiscoverCard } from "@reelvault/sdk/client";

import { formatUpcomingDay, groupUpcomingByDay } from "@/pages/web/upcoming/utils/upcoming-calendar";
import { overwriteGetLocale } from "@/paraglide/runtime";

function card(id: string, airDate: string | null, type: DiscoverCard["type"] = "episode"): DiscoverCard {
	return {
		id,
		type,
		title: `Title ${id}`,
		subtitle: type === "episode" ? "Series" : null,
		imagePath: null,
		year: 2026,
		airDate,
		seasonNumber: type === "episode" ? 1 : null,
		episodeNumber: type === "episode" ? 2 : null,
		absoluteNumber: null,
		available: true,
	};
}

describe("server-ordered calendar", () => {
	test("groups by UTC day without sorting the server items", () => {
		const items = [card("ep-2", "2026-12-20"), card("movie-1", "2026-12-10", "movie"), card("ep-1", "2026-12-20")];
		const groups = groupUpcomingByDay(items);

		expect(groups.map((group) => [group.day, group.items.map((item) => item.id)])).toEqual([
			["2026-12-20", ["ep-2", "ep-1"]],
			["2026-12-10", ["movie-1"]],
		]);
	});

	test("cards without a day still have one group", () => {
		expect(groupUpcomingByDay([card("unknown", null)]).map((group) => group.day)).toEqual([""]);
	});

	test("a date-only day label stays on the server's day in a negative UTC offset", () => {
		const previous = process.env.TZ;
		process.env.TZ = "America/New_York";
		overwriteGetLocale(() => "en");
		try {
			expect(formatUpcomingDay("2026-12-20")).toContain("December 20, 2026");
		} finally {
			if (previous === undefined) delete process.env.TZ;
			else process.env.TZ = previous;
			overwriteGetLocale(() => "en");
		}
	});
});
