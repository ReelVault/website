import { describe, expect, test } from "bun:test";

import { getAppDirection } from "@/utils/locale";

describe("document direction", () => {
	test("shipped locales resolve to ltr", () => {
		for (const locale of ["en", "pl", "de", "es", "fr", "it", "pt"]) {
			expect(getAppDirection(locale)).toBe("ltr");
		}
		expect(getAppDirection("en-US")).toBe("ltr");
	});

	test("right-to-left language subtags resolve to rtl", () => {
		expect(getAppDirection("ar")).toBe("rtl");
		expect(getAppDirection("he-IL")).toBe("rtl");
		expect(getAppDirection("fa_IR")).toBe("rtl");
	});
});
