import { describe, expect, it } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { checkProperty, custom } from "@/test-utils/property.helper";
import {
	formatAudioChannels,
	formatBitrate,
	formatCountdown,
	formatDate,
	formatDateOnly,
	formatDateTime,
	formatFullDateTime,
	formatNumber,
	formatRating,
	formatTimeAgo,
	formatTimestamp,
	formatWeekday,
	getRelativeTimeFormatter,
	shortDateFormatter,
	shortTimeFormatter,
} from "@/utils/format-utils";

// The assertions below expect English formatting; without this pin the
// preferred-language strategy picks the shell locale (pl-PL → "1,5 KB").
overwriteGetLocale(() => "en");

const THOUSAND_GROUPING_REGEX = /1[,\s\u00a0\u202f]?000/;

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

	it("formatDateOnly keeps a calendar day in a negative UTC offset and rejects impossible days", () => {
		const previous = process.env.TZ;
		process.env.TZ = "America/Los_Angeles";
		try {
			expect(formatDateOnly("2024-01-01")).toBe("Jan 1, 2024");
			expect(formatDateOnly("2024-02-29")).toBe("Feb 29, 2024");
			expect(formatDateOnly("2024-02-30")).toBe("—");
			expect(formatDateOnly(null)).toBe("—");
		} finally {
			if (previous === undefined) delete process.env.TZ;
			else process.env.TZ = previous;
		}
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

describe("formatBitrate and formatAudioChannels", () => {
	it("formats bitrate with a locale decimal separator and keeps absent values empty", () => {
		expect(formatBitrate(12_000_000)).toBe("12.0 Mbps");
		expect(formatBitrate(1_500_000)).toBe("1.5 Mbps");
		expect(formatBitrate(null)).toBeNull();
		expect(formatBitrate(0)).toBeNull();
	});

	it("labels channel layouts and falls back to the probed layout", () => {
		expect(formatAudioChannels(1, null)).toBe("Mono");
		expect(formatAudioChannels(2, null)).toBe("Stereo (2.0)");
		expect(formatAudioChannels(6, null)).toBe("5.1 Surround");
		expect(formatAudioChannels(8, null)).toBe("7.1 Surround");
		expect(formatAudioChannels(2, "5.1")).toBe("5.1");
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

	it("relative-time formatters use the region-qualified locale tag", () => {
		expect(getRelativeTimeFormatter(undefined, "pt").resolvedOptions().locale).toBe("pt-BR");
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
