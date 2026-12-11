import { describe, expect, test } from "bun:test";
import { hasNewContent, newContentKind } from "@/utils/new-content-badge";

const NOW = Date.parse("2026-11-29T00:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

describe("optional new-content field", () => {
	test("a date within 14 days marks new content; older, absent and invalid values do not", () => {
		expect(hasNewContent({ latestMediaCreatedAt: daysAgo(13) }, NOW)).toBe(true);
		expect(hasNewContent({ latestMediaCreatedAt: daysAgo(15) }, NOW)).toBe(false);
		expect(hasNewContent({}, NOW)).toBe(false);
		expect(hasNewContent({ latestMediaCreatedAt: "not a date" }, NOW)).toBe(false);
		expect(hasNewContent({ newContent: "episodes" }, NOW)).toBe(true);
		expect(newContentKind({ type: "tv_show", latestMediaCreatedAt: daysAgo(2) }, NOW)).toBe("episodes");
		expect(newContentKind({ type: "movie", newContent: "title" }, NOW)).toBe("title");
	});
});
