import { afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { hasNewContent, newContentKind } from "@/utils/new-content-badge";
import { ensureDom, registerDomSuite } from "./ui/register-dom";

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");
const { PosterCallout } = await import("@/components/cards/poster-callout");

const NOW = Date.parse("2026-11-29T00:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

afterEach(() => cleanup());
registerDomSuite();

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

	test("series get a New season ribbon and movies get Recently added", () => {
		// PosterCallout resolves the 14-day window against the real clock; pin it to NOW so the fixture does not age out.
		const now = spyOn(Date, "now").mockReturnValue(NOW);
		const show = render(<PosterCallout metadata={{ type: "tv_show", title: "Series", latestMediaCreatedAt: daysAgo(2) }} />);
		expect(show.getByText("New season")).not.toBeNull();
		expect(show.getByText("New content in Series")).not.toBeNull();
		expect(show.container.querySelector('[role="img"]')).toBeNull();
		expect(show.getByText("New season").parentElement?.className).toContain("absolute");
		cleanup();

		const movie = render(<PosterCallout metadata={{ type: "movie", title: "Film", newContent: "title" }} />);
		expect(movie.getByText("Recently added")).not.toBeNull();
		expect(movie.getByText("New content in Film")).not.toBeNull();
		now.mockRestore();
	});

	test("cards without the field render no ribbon", () => {
		const view = render(<PosterCallout metadata={{ type: "movie", title: "Old film" }} />);

		expect(view.container.textContent).toBe("");
	});
});
