import { describe, expect, it } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { getYearFromDate } from "@/utils/date-utils";
import { formatDuration } from "@/utils/duration-utils";
import { formatFileSize, parentFolderPath } from "@/utils/file-utils";
import {
	formatCountdown,
	formatDate,
	formatDateTime,
	formatFullDateTime,
	formatNumber,
	formatRating,
	formatTimeAgo,
	formatTimestamp,
	formatWeekday,
	shortDateFormatter,
	shortTimeFormatter,
} from "@/utils/format-utils";
import { checkProperty, custom } from "./helpers/property.helper";

// The assertions below expect English formatting; without this pin the
// preferred-language strategy picks the shell locale (pl-PL → "1,5 KB").
overwriteGetLocale(() => "en");

const THOUSAND_GROUPING_REGEX = /1[,\s\u00a0\u202f]?000/;

describe("formatDuration", () => {
	it("returns em dash for falsy input", () => {
		expect(formatDuration(0)).toBe("—");
		expect(formatDuration(null)).toBe("—");
		expect(formatDuration(undefined)).toBe("—");
	});

	it("formats minutes only below an hour", () => {
		expect(formatDuration(59 * 60 + 59)).toBe("59m");
	});

	it("formats hours and minutes above an hour", () => {
		expect(formatDuration(3600 * 2 + 60 * 5 + 30)).toBe("2h 5m");
	});
});

describe("invalid date handling", () => {
	it("renders an em dash instead of throwing RangeError", () => {
		expect(formatDate("not-a-date")).toBe("—");
		expect(formatDateTime("not-a-date")).toBe("—");
		expect(formatTimeAgo("not-a-date")).toBe("—");
	});

	it("keeps valid dates formatted", () => {
		expect(formatDate("2024-01-15T00:00:00.000Z")).not.toBe("—");
	});

	it("the shared short formatters also survive an invalid date", () => {
		expect(shortDateFormatter.format(new Date("not-a-date"))).toBe("—");
		expect(shortTimeFormatter.format(new Date("not-a-date"))).toBe("—");
	});
});

describe("formatCountdown", () => {
	it("pads single-digit seconds", () => {
		expect(formatCountdown(65)).toBe("1:05");
	});

	it("does not pad minutes", () => {
		expect(formatCountdown(9)).toBe("0:09");
		expect(formatCountdown(600)).toBe("10:00");
	});
});

describe("formatTimestamp", () => {
	it("pads minutes and seconds under an hour", () => {
		expect(formatTimestamp(65.4)).toBe("01:05");
	});

	it("includes hours above one hour", () => {
		expect(formatTimestamp(3600 + 60)).toBe("01:01:00");
	});
});

describe("formatFileSize", () => {
	it("returns 0 Bytes for zero", () => {
		expect(formatFileSize(0)).toBe("0 Bytes");
	});

	it("formats kilobytes with locale decimals", () => {
		expect(formatFileSize(1536)).toBe("1.5 KB");
	});
});

describe("locale-aware formatters", () => {
	it("formatRating handles null and formats decimal", () => {
		expect(formatRating(null)).toBe("—");
		expect(formatRating(undefined)).toBe("—");
		expect(formatRating(8.5)).toBe("8.5");
	});

	it("formatNumber handles null and formats with groupings", () => {
		expect(formatNumber(null)).toBe("—");
		expect(formatNumber(1000)).toMatch(THOUSAND_GROUPING_REGEX);
	});

	it("formatDate and formatDateTime handle null gracefully", () => {
		expect(formatDate(null)).toBe("—");
		expect(formatDateTime(null)).toBe("—");
	});

	it("parent folder paths split POSIX and Windows paths", () => {
		expect(parentFolderPath("/media/movies/Anthology/movie.mkv")).toBe("/media/movies/Anthology");
		expect(parentFolderPath("D:\\Media\\Anthology\\movie.mkv")).toBe("D:/Media/Anthology");
		expect(parentFolderPath("movie.mkv")).toBe("");
	});

	it("formatTimeAgo formats recent thresholds in English", () => {
		expect(formatTimeAgo(null)).toBe("—");
		expect(formatTimeAgo(Date.now() - 10 * 1000)).toBe("Just now");
		expect(formatTimeAgo(Date.now() - 5 * 60 * 1000)).toBe("5 min. ago");
		expect(formatTimeAgo(Date.now() - 2 * 60 * 60 * 1000)).toBe("2 hr. ago");
		expect(formatTimeAgo(Date.now() - 24 * 60 * 60 * 1000)).toBe("Yesterday");
		expect(formatTimeAgo(Date.now() - 5 * 24 * 60 * 60 * 1000)).toBe("5 days ago");
	});
});

const DATEISH_VALUES: Array<Date | string | number | null | undefined> = [
	null,
	undefined,
	new Date(Number.NaN),
	"not-a-date",
	"",
	"2026-13-45",
	"yesterday",
	Number.NaN,
	Number.POSITIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
	-1,
	0,
	1_700_000_000_000,
	new Date(1_700_000_000_000),
	"2026-01-02T03:04:05.000Z",
	"2026-01-02",
	8_639_999_999_999,
];

function parsesToDate(value: Date | string | number): boolean {
	return !Number.isNaN(value instanceof Date ? value.getTime() : new Date(value).getTime());
}

function outcomeOf(formatted: string): "invalid" | "valid" {
	return formatted === "—" ? "invalid" : "valid";
}

it("a date formatter never throws and answers the em dash exactly for an unparsable date", () => {
	checkProperty(
		custom((random) => DATEISH_VALUES[Math.floor(random() * DATEISH_VALUES.length)]),
		(value) => {
			const expected = value === null || value === undefined || !parsesToDate(value) ? "invalid" : "valid";

			expect(outcomeOf(formatDate(value))).toBe(expected);
			expect(outcomeOf(formatDateTime(value))).toBe(expected);
			expect(outcomeOf(formatFullDateTime(value))).toBe(expected);
			expect(outcomeOf(formatWeekday(value))).toBe(expected);
			expect(outcomeOf(formatTimeAgo(value))).toBe(expected);
		},
		{ runs: 500, seed: 0x44415445 },
	);
});

it("a short date or time formatter never throws on an invalid Date or number", () => {
	const NUMERIC_VALUES: Array<Date | number | undefined> = [
		undefined,
		new Date(Number.NaN),
		Number.NaN,
		Number.POSITIVE_INFINITY,
		-1,
		0,
		1_700_000_000_000,
		new Date(1_700_000_000_000),
	];

	checkProperty(
		custom((random) => NUMERIC_VALUES[Math.floor(random() * NUMERIC_VALUES.length)]),
		(value) => {
			const parses = value === undefined || (value instanceof Date ? !Number.isNaN(value.getTime()) : Number.isFinite(value));
			const expected = parses ? "valid" : "invalid";

			expect(outcomeOf(shortTimeFormatter.format(value))).toBe(expected);
			expect(outcomeOf(shortDateFormatter.format(value))).toBe(expected);
			expect(shortTimeFormatter.formatToParts(value).length).toBeGreaterThan(0);
			expect(shortDateFormatter.formatToParts(value).length).toBeGreaterThan(0);
		},
		{ runs: 300, seed: 0x54494d45 },
	);
});

it("a year is read only from a date string that parses", () => {
	const STRINGS = ["", "2026-01-02", "not-a-date", "2026-13-45", "1970-01-01T00:00:00Z", "yesterday"];

	checkProperty(
		custom((random) => STRINGS[Math.floor(random() * STRINGS.length)]),
		(value) => {
			const parsed = new Date(value ?? "");
			const expected = value === undefined || value === "" || Number.isNaN(parsed.getTime()) ? "N/A" : parsed.getFullYear();

			expect(getYearFromDate(value)).toBe(expected);
		},
		{ runs: 100, seed: 0x59454152 },
	);
});
