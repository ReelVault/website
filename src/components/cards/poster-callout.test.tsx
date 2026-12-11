import { afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { resolvePosterCallout } from "@/components/cards/poster-callout.utils";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");
const { PosterCallout } = await import("@/components/cards/poster-callout");
const { Top10Rank } = await import("@/components/cards/top10-rank");

afterEach(() => cleanup());
registerDomSuite();

const NOW = Date.parse("2026-11-29T00:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

describe("poster call-out labels", () => {
	test("only the three server-backed labels exist, with Top 10 winning over new content", () => {
		const freshShow = { type: "tv_show", newContent: "episodes" as const };

		expect(resolvePosterCallout("top10", { ...freshShow, newContent: "title" })).toBe("top10");
		expect(resolvePosterCallout(undefined, freshShow)).toBe("new_season");
		expect(resolvePosterCallout(undefined, { type: "movie", newContent: "title" })).toBe("recently_added");
		expect(resolvePosterCallout(undefined, { type: "movie" })).toBeNull();
	});

	test("one absolute ribbon renders at a time without role=img", () => {
		const top10 = render(<PosterCallout callout="top10" metadata={{ type: "movie", title: "Film", newContent: "title" }} />);
		expect(top10.getByText("Top 10")).not.toBeNull();
		expect(top10.queryByText("Recently added")).toBeNull();
		expect(top10.container.querySelector('[role="img"]')).toBeNull();
		expect(top10.container.firstElementChild?.className).toContain("absolute");
		expect(top10.container.firstElementChild?.className).toContain("pointer-events-none");
		cleanup();

		const empty = render(<PosterCallout metadata={{ type: "movie", title: "Old film" }} />);
		expect(empty.container.textContent).toBe("");
		cleanup();

		const show = render(<PosterCallout metadata={{ type: "tv_show", title: "Series", newContent: "episodes" }} />);
		expect(show.getByText("New season")).not.toBeNull();
		expect(show.getByText("New content in Series")).not.toBeNull();
	});

	test("the rank numeral is decorative and non-interactive", () => {
		const view = render(<Top10Rank rank={7} />);
		const numeral = view.getByText("7").closest("svg");

		expect(numeral?.getAttribute("aria-hidden")).toBe("true");
		expect(numeral?.getAttribute("class")).toContain("absolute");
		expect(numeral?.getAttribute("class")).toContain("pointer-events-none");
		expect(numeral?.closest("button, a")).toBeNull();
	});
});

describe("new-content-badge", () => {
	describe("optional new-content field", () => {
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
});
