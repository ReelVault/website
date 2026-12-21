import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter();

const { cleanup, render } = await import("@testing-library/react");
const { WatchlistGrid } = await import("@/pages/web/watchlist/sections/watchlist-grid");

const noop = () => undefined;

function renderGrid(filter: "all" | "movie" | "tv_show", search = "") {
	return render(
		<WatchlistGrid
			metadata={[]}
			total={0}
			page={1}
			totalPages={1}
			filter={filter}
			search={search}
			sort="added"
			isLoading={false}
			onSearchChange={noop}
			onFilterChange={noop}
			onSortChange={noop}
			onPageChange={noop}
		/>,
	);
}

afterEach(cleanup);
registerDomSuite(() => mock.restore());

describe("watchlist empty state copy", () => {
	test("a movie filter without results explains the filtered list instead of asking to add catalog titles", () => {
		const view = renderGrid("movie");

		expect(view.getByText(m.web_no_movies_on_watchlist())).toBeTruthy();
		expect(view.getByText(m.web_watchlist_no_movies_description())).toBeTruthy();
		expect(view.queryByText(m.web_add_catalog_titles_hint())).toBeNull();
	});

	test("a series filter without results uses the series-specific description", () => {
		const view = renderGrid("tv_show");

		expect(view.getByText(m.web_no_series_on_watchlist())).toBeTruthy();
		expect(view.getByText(m.web_watchlist_no_series_description())).toBeTruthy();
		expect(view.queryByText(m.web_add_catalog_titles_hint())).toBeNull();
	});

	test("an unfiltered empty watchlist keeps the add-titles hint and search keeps its own copy", () => {
		const unfiltered = renderGrid("all");
		expect(unfiltered.getByText(m.web_add_catalog_titles_hint())).toBeTruthy();
		unfiltered.unmount();

		const searched = renderGrid("movie", "missing");
		expect(searched.getByText(m.web_watchlist_no_matches())).toBeTruthy();
		expect(searched.getByText(m.web_watchlist_no_matches_description())).toBeTruthy();
	});
});
