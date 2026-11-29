import { describe, expect, test } from "bun:test";
import type { DiscoverCard } from "@/client/discover-api";
import { randomPickQuery, upcomingQuery } from "@/client/discover-api";
import { discoveryKeys } from "@/client/utils/query-keys";
import { groupUpcomingByDay } from "@/pages/web/upcoming/utils/upcoming-calendar";
import {
	addUtcDays,
	isDateOnly,
	resolveUpcomingRange,
	UPCOMING_DEFAULT_DAYS,
	upcomingSearchValidator,
	upcomingSearchWithPage,
} from "@/types/upcoming-search";

const now = new Date("2026-11-29T12:00:00.000Z");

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

describe("upcoming request payload", () => {
	test("sends the full date range, filters and server page", () => {
		expect(
			upcomingQuery({
				from: "2026-12-01",
				to: "2026-12-31",
				libraryId: "lib-1",
				type: "episode",
				page: 3,
				limit: 20,
			}),
		).toEqual({ from: "2026-12-01", to: "2026-12-31", libraryId: "lib-1", type: "episode", page: 3, limit: 20 });
	});

	test("omits defaults so the server owns the range and page", () => {
		expect(upcomingQuery({ from: "2026-12-01", to: "2026-12-31", type: "any", page: 1, libraryId: "" })).toEqual({
			from: "2026-12-01",
			to: "2026-12-31",
		});
	});

	test("resolves a 30-day UTC window and falls back on an inverted one", () => {
		expect(resolveUpcomingRange({}, now)).toEqual({ from: "2026-11-29", to: "2026-12-29" });
		expect(resolveUpcomingRange({ from: "2026-12-01" }, now)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
		expect(resolveUpcomingRange({ from: "2026-12-31", to: "2026-12-01" }, now)).toEqual({
			from: "2026-11-29",
			to: addUtcDays("2026-11-29", UPCOMING_DEFAULT_DAYS),
		});
	});

	test("date-only values must be real UTC days", () => {
		expect(isDateOnly("2026-12-01")).toBe(true);
		expect(isDateOnly("2026-02-30")).toBe(false);
		expect(isDateOnly("2026-12-01T00:00:00Z")).toBe(false);
	});

	test("validator drops invalid filters and keeps a valid page", () => {
		expect(upcomingSearchValidator({ from: "2026-02-30", to: "2026-12-31", type: "unknown", libraryId: "", page: "3" })).toEqual({
			to: "2026-12-31",
			page: 3,
		});
		expect(upcomingSearchWithPage({ from: "2026-12-01", page: 4 }, 5)).toEqual({ from: "2026-12-01", page: 5 });
		expect(upcomingSearchWithPage({ from: "2026-12-01", page: 4 }, 1)).toEqual({ from: "2026-12-01", page: undefined });
	});

	test("calendar and random keys do not share a cache bucket", () => {
		expect(discoveryKeys.upcoming({ page: 2 })).not.toEqual(discoveryKeys.random({ unwatched: true }, 0));
		expect(discoveryKeys.random({ unwatched: true }, 0)).not.toEqual(discoveryKeys.random({ unwatched: true }, 1));
	});
});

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
});

describe("random request payload", () => {
	test("asks for one unwatched candidate from the server", () => {
		expect(randomPickQuery({ type: "any", unwatched: true })).toEqual({ unwatched: true });
		expect(randomPickQuery({ type: "episode", unwatched: true, libraryId: "lib-1", genreId: "genre-1" })).toEqual({
			type: "episode",
			unwatched: true,
			libraryId: "lib-1",
			genreId: "genre-1",
		});
	});
});
