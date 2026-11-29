import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { hasNewContent } from "@/utils/new-content-badge";
import { ensureDom, unregisterDom } from "./ui/register-dom";

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");
const { NewContentBadge } = await import("@/components/cards/new-content-badge");

const NOW = Date.parse("2026-11-29T00:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

afterEach(() => cleanup());
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

describe("optional new-content field", () => {
	test("a date within 14 days marks new content; older, absent and invalid values do not", () => {
		expect(hasNewContent({ latestMediaCreatedAt: daysAgo(13) }, NOW)).toBe(true);
		expect(hasNewContent({ latestMediaCreatedAt: daysAgo(15) }, NOW)).toBe(false);
		expect(hasNewContent({}, NOW)).toBe(false);
		expect(hasNewContent({ latestMediaCreatedAt: "not a date" }, NOW)).toBe(false);
		expect(hasNewContent({ newContent: "episodes" }, NOW)).toBe(true);
	});

	test("TV cards say New episodes, movie cards say New, both with accessible names", () => {
		const show = render(<NewContentBadge metadata={{ type: "tv_show", title: "Series", latestMediaCreatedAt: daysAgo(2) }} />);
		expect(show.getByText("New episodes")).not.toBeNull();
		expect(show.getByLabelText("New content in Series")).not.toBeNull();
		cleanup();

		const movie = render(<NewContentBadge metadata={{ type: "movie", title: "Film", latestMediaCreatedAt: daysAgo(2) }} />);
		expect(movie.getByText("New")).not.toBeNull();
		expect(movie.getByLabelText("New content in Film")).not.toBeNull();
	});

	test("cards without the field render no badge", () => {
		const view = render(<NewContentBadge metadata={{ type: "movie", title: "Old film" }} />);

		expect(view.container.textContent).toBe("");
	});
});
