import { describe, expect, test } from "bun:test";
import { hasNewContent, newContentKind } from "@/utils/new-content-badge";

const FRESH_DATE = "2026-11-28T00:00:00.000Z";

describe("server-provided new-content field", () => {
	test("an explicit null means no badge, even with a fresh media date", () => {
		expect(newContentKind({ newContent: null, latestMediaCreatedAt: FRESH_DATE })).toBeNull();
		expect(hasNewContent({ newContent: null, latestMediaCreatedAt: FRESH_DATE })).toBe(false);
	});

	test("the server's kind passes through unchanged", () => {
		expect(newContentKind({ newContent: "title" })).toBe("title");
		expect(newContentKind({ newContent: "episodes", latestMediaCreatedAt: FRESH_DATE })).toBe("episodes");
		expect(hasNewContent({ newContent: "episodes" })).toBe(true);
	});

	test("absent fields render no badge — the client does not recompute a window from the date", () => {
		expect(newContentKind({})).toBeNull();
		expect(newContentKind({ latestMediaCreatedAt: FRESH_DATE })).toBeNull();
		expect(hasNewContent({ latestMediaCreatedAt: "not a date" })).toBe(false);
	});
});
