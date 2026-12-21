import { describe, expect, it } from "bun:test";

import { formatDuration } from "@/utils/duration-utils";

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
