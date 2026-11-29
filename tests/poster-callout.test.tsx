import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { resolvePosterCallout } from "@/components/cards/poster-callout";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./ui/register-dom";

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");
const { PosterCallout } = await import("@/components/cards/poster-callout");
const { Top10Rank } = await import("@/components/cards/top10-rank");

afterEach(() => cleanup());
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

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
		const numeral = view.getByText("7");

		expect(numeral.getAttribute("aria-hidden")).toBe("true");
		expect(numeral.className).toContain("absolute");
		expect(numeral.className).toContain("pointer-events-none");
		expect(numeral.closest("button, a")).toBeNull();
	});
});
