import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The poster rating badge opens a tooltip with the per-source breakdown.
 * A tooltip is a non-interactive surface, so the breakdown stays plain text:
 * the same sources with working, named links live in the Ratings tab.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

function MockTooltip({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}

function MockTooltipTrigger({ render }: { render?: ReactNode }) {
	return <>{render}</>;
}

function MockTooltipContent({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}

await mock.module("@/components/ui/tooltip", () => ({
	Tooltip: MockTooltip,
	TooltipContent: MockTooltipContent,
	TooltipTrigger: MockTooltipTrigger,
}));
await mock.module("@/hooks/use-media-query", () => ({ useMediaQuery: () => false }));
await mock.module("@/pages/web/details/components/details-user-rating", () => ({ DetailsUserRating: () => null }));

const { cleanup, render } = await import("@testing-library/react");
const { DetailsHeaderPoster } = await import("@/pages/web/details/components/details-header-poster");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("details header poster rating tooltip", () => {
	test("the breakdown is text without links, and the badge keeps its name", () => {
		const view = render(
			<DetailsHeaderPoster
				metadataId="title-1"
				title="Anthology"
				rating={{
					avgScore: 8.5,
					scores: [
						{ source: "imdb", url: "https://www.imdb.com/title/tt1", label: "IMDb", value: 8.5, maxValue: 10, votes: 1200 },
						{ source: "tmdb", url: null, label: null, value: 7, maxValue: 10, votes: 0 },
					],
				}}
			/>,
		);

		expect(view.getByRole("img", { name: "Rated 8.5 out of 10" })).toBeTruthy();
		expect(view.container.textContent).toContain("IMDb");
		expect(view.container.textContent).toContain(": 8.5/10 (1200)");
		expect(view.container.textContent).toContain("TMDB");
		expect(view.container.querySelector("a")).toBeNull();
	});
});
