import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * A details page can carry several section carousels; their scroll buttons
 * must be named by the section they scroll, not by one generic slide label.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { DetailsCarousel } = await import("@/pages/web/details/components/details-carousel");

afterEach(cleanup);
afterAll(() => {
	unregisterDom();
});

describe("details carousel scroll button names", () => {
	test("previous and next are named by the section label", () => {
		const view = render(
			<DetailsCarousel
				label="Cast & Crew"
				items={[
					{ key: "one", children: <span>One</span> },
					{ key: "two", children: <span>Two</span> },
				]}
			/>,
		);

		expect(view.getByRole("button", { name: "Previous slide in Cast & Crew" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Next slide in Cast & Crew" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Previous slide" })).toBeNull();
		expect(view.queryByRole("button", { name: "Next slide" })).toBeNull();
	});

	test("without a section label the generic slide names remain", () => {
		const view = render(
			<DetailsCarousel
				items={[
					{ key: "one", children: <span>One</span> },
					{ key: "two", children: <span>Two</span> },
				]}
			/>,
		);

		expect(view.getByRole("button", { name: "Previous slide" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Next slide" })).toBeTruthy();
	});
});
