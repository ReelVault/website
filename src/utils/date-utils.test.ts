import { expect, it } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { checkProperty, custom } from "@/test-utils/property.helper";
import { formatMonthName, formatWeekdayName, getYearFromDate } from "@/utils/date-utils";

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

it("a year is read only from a date string that parses", () => {
	const STRINGS = ["", "2026-01-02", "not-a-date", "2026-13-45", "1970-01-01T00:00:00Z", "yesterday"];

	checkProperty(
		custom((random) => STRINGS[Math.floor(random() * STRINGS.length)]),
		(value) => {
			const parsed = new Date(value ?? "");
			const expected = value === undefined || value === "" || Number.isNaN(parsed.getTime()) ? "n/a" : parsed.getFullYear();

			expect(getYearFromDate(value)).toBe(expected);
		},
		{ runs: 100, seed: 0x59454152 },
	);
});
