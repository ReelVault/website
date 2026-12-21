import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Toggling a title in or out of the watchlist invalidates the list: when the
 * refetch fails, the page (hero, grid, sidebar) must stay instead of being
 * swapped for the error screen.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

let watchlistError: Error | null = null;
let watchlistHasData = true;

function WatchlistHeroMarker() {
	return <div>watchlist hero</div>;
}

function WatchlistGridMarker() {
	return <div>watchlist grid</div>;
}

function WatchlistSidebarMarker() {
	return <div>watchlist sidebar</div>;
}

await mock.module("@/pages/web/watchlist/use-watchlist-page", () => ({
	useWatchlistPage: () => ({
		metadata: [{ id: "meta-1" }],
		counts: { movies: 1, series: 0 },
		filters: { q: "", type: "all", sort: "added", page: 1, total: 1, totalPages: 1 },
		actions: { setQuery: () => undefined, setType: () => undefined, setSort: () => undefined, setPage: () => undefined },
		hasData: watchlistHasData,
		isLoading: false,
		error: watchlistError,
		refetch: () => Promise.resolve(),
	}),
}));
await mock.module("@/pages/web/watchlist/sections/watchlist-hero", () => ({ WatchlistHero: WatchlistHeroMarker }));
await mock.module("@/pages/web/watchlist/sections/watchlist-grid", () => ({ WatchlistGrid: WatchlistGridMarker }));
await mock.module("@/pages/web/watchlist/sections/watchlist-sidebar", () => ({ WatchlistSidebar: WatchlistSidebarMarker }));

const { default: WatchlistPage } = await import("@/pages/web/watchlist/watchlist-page");

afterEach(() => {
	cleanup();
	watchlistError = null;
	watchlistHasData = true;
});
registerDomSuite(() => mock.restore());

describe("watchlist page", () => {
	test("a failed refetch with cached items keeps hero, grid and sidebar", () => {
		watchlistError = new Error("refetch failed");
		const view = render(<WatchlistPage />);

		expect(view.getByText("watchlist hero")).toBeTruthy();
		expect(view.getByText("watchlist grid")).toBeTruthy();
		expect(view.getByText("watchlist sidebar")).toBeTruthy();
		expect(view.queryByText("Could not fetch the watchlist.")).toBeNull();
	});

	test("a failed read without cached data shows the error state", () => {
		watchlistError = new Error("load failed");
		watchlistHasData = false;
		const view = render(<WatchlistPage />);

		expect(view.getByText("Could not fetch the watchlist.")).toBeTruthy();
		expect(view.queryByText("watchlist grid")).toBeNull();
	});
});
