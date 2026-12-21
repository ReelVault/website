import { expect, it } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { checkProperty, custom } from "@/test-utils/property.helper";
import { formatMonthName, formatWeekdayName, getYearFromDate, getYearValue } from "@/utils/date-utils";
import { parseDateOnly } from "@/utils/format-utils";

// Missing years answer with the localized no-data label; pin English so the
// expectation does not follow the shell locale.
overwriteGetLocale(() => "en");

it("month and weekday formatters pass the region-qualified locale tag to Intl", () => {
	overwriteGetLocale(() => "pt");
	const original = Intl.DateTimeFormat;
	const seen: Array<ConstructorParameters<typeof Intl.DateTimeFormat>[0]> = [];
	const RecordingDateTimeFormat = new Proxy(original, {
		construct(target, args: ConstructorParameters<typeof Intl.DateTimeFormat>) {
			seen.push(args[0]);

			return Reflect.construct(target, args);
		},
	});
	Object.defineProperty(Intl, "DateTimeFormat", { configurable: true, writable: true, value: RecordingDateTimeFormat });
	try {
		formatMonthName(0);
		formatWeekdayName(0);
	} finally {
		Object.defineProperty(Intl, "DateTimeFormat", { configurable: true, writable: true, value: original });
		overwriteGetLocale(() => "en");
	}

	expect(seen).toEqual(["pt-BR", "pt-BR"]);
});

function expectedYear(value: string | undefined): string | number {
	if (!value) return "n/a";

	const dateOnly = parseDateOnly(value);
	if (dateOnly) return dateOnly.getUTCFullYear();

	const parsed = new Date(value);

	return Number.isNaN(parsed.getTime()) ? "n/a" : parsed.getFullYear();
}

it("a year is read only from a date string that parses", () => {
	const STRINGS = ["", "2026-01-02", "2024-01-01", "not-a-date", "2026-13-45", "1970-01-01T00:00:00Z", "yesterday"];

	checkProperty(
		custom((random) => STRINGS[Math.floor(random() * STRINGS.length)]),
		(value) => {
			expect(getYearFromDate(value)).toBe(expectedYear(value));
		},
		{ runs: 100, seed: 0x59454152 },
	);
});

it("date-only years stay on their calendar year in a negative UTC offset", () => {
	const previous = process.env.TZ;
	process.env.TZ = "America/New_York";
	try {
		expect(getYearFromDate("2024-01-01")).toBe(2024);
		expect(getYearValue("2024-01-01")).toBe(2024);
		expect(getYearFromDate("not-a-date")).toBe("n/a");
		expect(getYearValue("not-a-date")).toBeNull();
	} finally {
		if (previous === undefined) delete process.env.TZ;
		else process.env.TZ = previous;
	}
});
