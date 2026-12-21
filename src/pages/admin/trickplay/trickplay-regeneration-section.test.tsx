import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Bulk selection of titles for trickplay regeneration: pick titles from a search, see
 * the running count, never select more than the server accepts in one request (50), and
 * send exactly the selected ids as one `titles` scope request.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const regenerateCalls: unknown[] = [];
const searchTitles = Array.from({ length: 55 }, (_, index) => ({
	id: `title-${index + 1}`,
	title: `Title ${index + 1}`,
	type: index === 0 ? ("tv_show" as const) : ("movie" as const),
}));
let librariesMode: "ok" | "loading" | "error" | "empty-error" = "ok";
let librariesRefetchCalls = 0;
let searchFailed = false;
let searchRefetchCalls = 0;
let seasonsFailed = false;
let seasonsRefetchCalls = 0;

await mock.module("@/client/hooks/use-admin-trickplay", () => ({
	useRegenerateTrickplay: () => ({
		isPending: false,
		mutateAsync: (params: unknown) => {
			regenerateCalls.push(params);

			return Promise.resolve({ enqueued: 0, operationId: "op-1" });
		},
	}),
	useTrickplayRegenerationReport: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-libraries", () => ({
	useAdminLibraries: () =>
		librariesMode === "error" || librariesMode === "empty-error"
			? {
					libraries: [],
					hasData: librariesMode === "empty-error",
					isLoading: false,
					error: new Error("offline"),
					refetch: () => {
						librariesRefetchCalls += 1;

						return Promise.resolve();
					},
				}
			: {
					libraries: [],
					hasData: true,
					isLoading: librariesMode === "loading",
					error: null,
					refetch: () => Promise.resolve(),
				},
}));

await mock.module("@/client/hooks/use-title-search", () => ({
	useTitleSearch: () => ({
		query: "title",
		setQuery: () => undefined,
		titles: searchFailed ? [] : searchTitles,
		isLoading: false,
		isFetching: false,
		isError: searchFailed,
		hasResults: !searchFailed,
		refetch: () => {
			searchRefetchCalls += 1;

			return Promise.resolve();
		},
	}),
}));

await mock.module("@/client/hooks/use-seasons", () => ({
	useSeasons: () =>
		seasonsFailed
			? {
					data: undefined,
					isError: true,
					refetch: () => {
						seasonsRefetchCalls += 1;

						return Promise.resolve();
					},
				}
			: { data: { data: [] }, isError: false, refetch: () => Promise.resolve() },
}));

const { TrickplayRegenerationSection } = await import("@/pages/admin/trickplay/trickplay-regeneration-section");

beforeEach(() => {
	regenerateCalls.length = 0;
	librariesMode = "ok";
	librariesRefetchCalls = 0;
	searchFailed = false;
	searchRefetchCalls = 0;
	seasonsFailed = false;
	seasonsRefetchCalls = 0;
});
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function titleButton(view: ReturnType<typeof render>, title: string): HTMLButtonElement {
	const button = view.getAllByRole("button", { name: title }).find((element) => element.textContent === title);
	if (!button) throw new Error(`no title button for ${title}`);

	return button as HTMLButtonElement;
}

describe("trickplay bulk title selection", () => {
	test("selecting titles marks them as pressed and shows the running count", async () => {
		const view = render(<TrickplayRegenerationSection />);

		fireEvent.click(titleButton(view, "Title 1"));
		fireEvent.click(titleButton(view, "Title 2"));

		await waitFor(() => expect(view.getByText("Selected: 2")).toBeTruthy());
		expect(titleButton(view, "Title 1").getAttribute("aria-pressed")).toBe("true");
		expect(titleButton(view, "Title 2").getAttribute("aria-pressed")).toBe("true");
	});

	test("the selection never exceeds the 50 titles one request accepts", async () => {
		const view = render(<TrickplayRegenerationSection />);

		for (let index = 1; index <= 51; index += 1) fireEvent.click(titleButton(view, `Title ${index}`));

		await waitFor(() => expect(view.getByText("Selected: 50")).toBeTruthy());
		expect(titleButton(view, "Title 51").getAttribute("aria-pressed")).toBe("false");
		expect(titleButton(view, "Title 51").disabled).toBe(true);
	});

	test("filling the missing previews sends exactly the selected ids as one titles request", async () => {
		const view = render(<TrickplayRegenerationSection />);
		fireEvent.click(titleButton(view, "Title 3"));
		fireEvent.click(titleButton(view, "Title 4"));
		await waitFor(() => expect(view.getByText("Selected: 2")).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: "Fill missing for selected" }));

		await waitFor(() => expect(regenerateCalls).toEqual([{ scope: "titles", ids: ["title-3", "title-4"], force: false }]));
	});

	test("a failed libraries read shows an error with a retry instead of an empty grid", async () => {
		librariesMode = "error";
		const view = render(<TrickplayRegenerationSection />);

		expect(await view.findByText("Could not load libraries")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(librariesRefetchCalls).toBe(1));
	});

	test("an empty cached libraries answer keeps the empty grid when a refetch fails", () => {
		librariesMode = "empty-error";
		const view = render(<TrickplayRegenerationSection />);

		expect(view.queryByText("Could not load libraries")).toBeNull();
	});

	test("a loading libraries read shows skeletons instead of an empty grid", async () => {
		librariesMode = "loading";
		const view = render(<TrickplayRegenerationSection />);

		await waitFor(() => expect(view.container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0));
		expect(view.queryByText("Could not load libraries")).toBeNull();
	});

	test("a failed title search shows a retry instead of silently hiding the results", async () => {
		searchFailed = true;
		const view = render(<TrickplayRegenerationSection />);

		expect(await view.findByText("Could not load data")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(searchRefetchCalls).toBe(1));
	});

	test("a failed seasons read for the selected series shows a retry next to its buttons", async () => {
		seasonsFailed = true;
		const view = render(<TrickplayRegenerationSection />);

		fireEvent.click(titleButton(view, "Title 1"));

		expect(await view.findByText("Could not fetch seasons.")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(seasonsRefetchCalls).toBe(1));
	});

	test("clearing the selection empties the count and the pressed states", async () => {
		const view = render(<TrickplayRegenerationSection />);
		fireEvent.click(titleButton(view, "Title 5"));
		await waitFor(() => expect(view.getByText("Selected: 1")).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: "Clear selection" }));

		await waitFor(() => expect(view.queryByText("Selected: 1")).toBeNull());
		expect(titleButton(view, "Title 5").getAttribute("aria-pressed")).toBe("false");
		expect(regenerateCalls).toEqual([]);
	});
});
