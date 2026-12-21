import { describe, expect, test } from "bun:test";

import { discoveryKeys } from "@/client/utils/query-keys";
import {
	addUtcDays,
	isDateOnly,
	resolveUpcomingRange,
	UPCOMING_DEFAULT_DAYS,
	upcomingSearchValidator,
	upcomingSearchWithPage,
} from "@/types/upcoming-search";

const now = new Date("2026-11-29T12:00:00.000Z");

describe("upcoming request payload", () => {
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
