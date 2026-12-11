import { expect, it } from "bun:test";
import { checkProperty, custom } from "@/test-utils/property.helper";
import { getYearFromDate } from "@/utils/date-utils";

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
