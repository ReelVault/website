import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ComponentProps } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Dashboard shelves keep their cached cards when a background refetch fails. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, fireEvent, render } = await import("@testing-library/react");

function StubPosterRow({ items }: { items: unknown[] }) {
	return <div data-testid="poster-row">{items.length}</div>;
}
function StubPosterRowSkeleton() {
	return <div data-testid="poster-skeleton" />;
}

await mock.module("@/components/cards/poster-row", () => ({
	PosterRow: StubPosterRow,
	PosterRowSkeleton: StubPosterRowSkeleton,
}));

const { DashboardCarousel } = await import("@/pages/web/dashboard/components/dashboard-carousel");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

type RailQuery = ComponentProps<typeof DashboardCarousel>["query"];
type RailItem = ComponentProps<typeof DashboardCarousel>["items"][number];

const ITEMS: RailItem[] = [
	{ id: "a", title: "Alpha", type: "movie", releaseDate: "2020-01-01" },
	{ id: "b", title: "Beta", type: "movie", releaseDate: "2021-01-01" },
];

function railState(overrides: Partial<RailQuery> = {}): RailQuery {
	return {
		isPending: false,
		isError: false,
		error: null,
		data: undefined,
		refetch: () => Promise.reject(new Error("refetch not expected in this test")),
		...overrides,
	};
}

function renderCarousel(query: RailQuery) {
	return render(
		<DashboardCarousel
			items={ITEMS}
			label="Shelf"
			query={query}
			errorTitle="Shelf failed"
			emptyTitle="Nothing here"
			emptyDescription="Empty shelf"
		/>,
	);
}

describe("dashboard carousel states", () => {
	test("shows the error state when the query failed without data", () => {
		const view = renderCarousel(railState({ isError: true, error: new Error("boom") }));

		expect(view.getByText("Shelf failed")).toBeTruthy();
		expect(view.queryByTestId("poster-row")).toBeNull();
	});

	test("keeps the cached cards under a refresh-failed note with retry when a refetch fails with data present", () => {
		const refetch = mock(
			() =>
				new Promise<never>(() => {
					// Never settles: the retry button only needs to trigger the refetch call.
				}),
		);
		const view = renderCarousel(railState({ isError: true, error: new Error("boom"), data: { data: [1, 2] }, refetch }));

		expect(view.getByTestId("poster-row")).toBeTruthy();
		expect(view.queryByText("Shelf failed")).toBeNull();
		expect(view.getByRole("status").textContent).toBe("Could not refresh — showing the last loaded data.");
		expect(view.getByRole("button", { name: "Try again" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetch).toHaveBeenCalledTimes(1);
	});
});
