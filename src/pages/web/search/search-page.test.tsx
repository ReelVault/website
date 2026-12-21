import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * An empty answer is still an answer: coming back to a term with no hits
 * after the stale time and failing the refresh must keep the "no results"
 * state instead of reporting a failed search.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

let searchError = false;
let searchHasData = true;
let pluginItems: Array<Record<string, unknown>> = [];
let refetches = 0;

await mock.module("@/pages/web/search/use-search-page", () => ({
	useSearchPage: () => ({
		query: "anna",
		types: undefined,
		page: 1,
		results: [],
		totalPages: 0,
		isLoading: false,
		isFetching: false,
		isError: searchError,
		hasData: searchHasData,
		hasResults: false,
		refetch: () => {
			refetches += 1;

			return Promise.resolve();
		},
		actions: { setQuery: () => undefined, setTypes: () => undefined, setPage: () => undefined },
	}),
}));
await mock.module("@/client/hooks/use-plugin-ui", () => ({
	usePluginSearchProvider: () =>
		pluginItems.length > 0 ? { pluginId: "provider", endpoint: "search", requestEndpoint: "/v1/plugins/provider/request" } : null,
	usePluginSearch: () => ({
		items: pluginItems,
		request: () => undefined,
		requestingItem: null,
		isRequesting: false,
		isFetching: false,
		isUnsettled: false,
	}),
}));

const { default: SearchPage } = await import("@/pages/web/search/search-page");

afterEach(() => {
	cleanup();
	searchError = false;
	searchHasData = true;
	pluginItems = [];
	refetches = 0;
});
registerDomSuite(() => mock.restore());

describe("search page empty-cache gate", () => {
	test("empty cached data with a failed refetch keeps the no-results state", () => {
		searchError = true;
		const view = render(<SearchPage />);

		expect(view.getByText("No results")).toBeTruthy();
		expect(view.queryByText("Search failed")).toBeNull();
	});

	test("a failed read without cached data shows the search failure", () => {
		searchError = true;
		searchHasData = false;
		const view = render(<SearchPage />);

		expect(view.getByText("Search failed")).toBeTruthy();
		expect(view.queryByText("No results")).toBeNull();
	});

	test("a failed native search stays visible with a retry when plugin results exist", async () => {
		searchError = true;
		searchHasData = false;
		pluginItems = [{ providerId: "provider", externalId: "ext-1", mediaType: "movie", title: "Plugin result", state: "none" }];
		const view = render(<SearchPage />);

		expect(view.getByText("Search failed")).toBeTruthy();
		expect(view.getByText("Plugin result")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetches).toBe(1));
	});
});
