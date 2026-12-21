import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The discovery first screen: a failed refetch with cached shelves keeps the
 * shelves (no error state replaces them), and a cold failure of all three
 * shelves shows only the error — never the "catalog empty" state beside it.
 */

ensureDom();
overwriteGetLocale(() => "en");

interface ShelfState {
	data: { items: Array<{ id: string }>; reasons?: undefined } | undefined;
	isPending: boolean;
	isError: boolean;
}

let shelves: Record<string, ShelfState> = {};
let refetchCalls = 0;

const refetch = () => {
	refetchCalls++;

	return Promise.resolve();
};

await mockRouter();

await mock.module("@/client/hooks/use-discovery", () => ({
	useDiscoveryShelf: (shelf: string) => ({ ...shelves[shelf], refetch }),
}));

await mock.module("./sections/discovery-hero", () => ({
	DiscoveryHero: () => null,
}));

function StubTop10Row() {
	return <div data-testid="top10" />;
}

await mock.module("./components/top10-row", () => ({
	Top10Row: StubTop10Row,
}));

function StubDiscoverRow({ title, items }: { title: string; items: Array<{ id: string }> }) {
	return (
		<div>
			<span>{title}</span>
			<span>{items.map((item) => item.id).join(",")}</span>
		</div>
	);
}

await mock.module("./components/discover-row", () => ({
	DiscoverRow: StubDiscoverRow,
}));

await mock.module("@/hooks/use-in-view", () => ({
	useInView: () => ({ ref: () => undefined, inView: true }),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { default: DiscoveryPage } = await import("@/pages/web/discovery/discovery-page");

function shelfState(overrides: Partial<ShelfState> = {}): ShelfState {
	return { data: { items: [{ id: "title-1" }] }, isPending: false, isError: false, ...overrides };
}

function setAllShelves(state: ShelfState) {
	shelves = {
		recommendations: state,
		recommendedMovies: state,
		recommendedShows: state,
		trending: shelfState({ data: { items: [] } }),
		recentlyAddedMovies: shelfState({ data: { items: [] } }),
		recentlyAddedShows: shelfState({ data: { items: [] } }),
	};
}

afterEach(() => {
	shelves = {};
	refetchCalls = 0;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("discovery page first screen", () => {
	test("a failed refetch with cached shelves keeps the shelves and shows no error state", () => {
		setAllShelves(shelfState({ isError: true }));
		const view = render(<DiscoveryPage />);

		expect(view.getByText("Movies for you")).toBeTruthy();
		expect(view.getByTestId("top10")).toBeTruthy();
		expect(view.queryByText("Could not fetch suggestions.")).toBeNull();
		expect(view.queryByText("The catalog is still empty")).toBeNull();
	});

	test("a cold failure of all first-screen shelves shows only the error, with a retry", () => {
		setAllShelves(shelfState({ data: undefined, isError: true }));
		const view = render(<DiscoveryPage />);

		expect(view.getByText("Could not fetch suggestions.")).toBeTruthy();
		expect(view.queryByText("The catalog is still empty")).toBeNull();
		expect(view.queryByText("Movies for you")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetchCalls).toBeGreaterThan(0);
	});
});
