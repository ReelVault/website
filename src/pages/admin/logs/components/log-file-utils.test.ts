import { describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";

import { formatLogDate } from "./log-file-utils";

/**
 * The log timestamp follows the app locale's own hour cycle: 24-hour locales
 * (`pl`) must not show forced AM/PM markers, while `en-US` keeps them.
 */

const AM_PM_MARKER = /\b[AP]M\b/;

let locale: "pl" | "en" = "pl";
overwriteGetLocale(() => locale);

describe("formatLogDate", () => {
	test("uses the 24-hour cycle in a Polish locale, without AM/PM markers", () => {
		locale = "pl";

		const result = formatLogDate("2026-01-02T13:45:00.000Z");

		expect(result).not.toContain("AM");
		expect(result).not.toContain("PM");
	});

	test("uses the 12-hour cycle in an English locale", () => {
		locale = "en";

		const result = formatLogDate("2026-01-02T13:45:00.000Z");

		expect(result).toMatch(AM_PM_MARKER);
	});
});
