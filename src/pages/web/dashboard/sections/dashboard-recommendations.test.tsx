import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * With recommendations cached empty, a failed refetch must not flip the shelf
 * source back to the (failed, empty) recommendations query: the trending
 * fallback stays selected. A cold failure keeps the recommendations query.
 */

ensureDom();
overwriteGetLocale(() => "en");

interface ShelfState {
	data: { items: Array<{ id: string }>; reasons?: unknown } | undefined;
	isPending: boolean;
	isError: boolean;
	error: Error | null;
}

let shelves: Record<string, ShelfState> = {};

await mock.module("@/client/hooks/use-discovery", () => ({
	useDiscoveryShelf: (shelfName: string) => ({ ...shelves[shelfName], refetch: () => Promise.resolve() }),
	useDiscoveryDashboardRecommendations: () => ({ ...shelves.dashboardRecommendations, refetch: () => Promise.resolve() }),
}));

function StubDiscoverySection({ category, items }: { category: string; items: Array<{ id: string }> }) {
	return (
		<div>
			<span>{category}</span>
			<span>{items.map((item) => item.id).join(",")}</span>
		</div>
	);
}

await mock.module("@/pages/web/dashboard/components/dashboard-discovery-section", () => ({
	DashboardDiscoverySection: StubDiscoverySection,
}));

const { cleanup, render } = await import("@testing-library/react");
const { default: DashboardRecommendations } = await import("@/pages/web/dashboard/sections/dashboard-recommendations");

function shelf(overrides: Partial<ShelfState> = {}): ShelfState {
	return { data: undefined, isPending: false, isError: false, error: null, ...overrides };
}

const TRENDING_ITEMS = ["t1", "t2", "t3", "t4", "t5", "t6"].map((id) => ({ id }));

afterEach(() => {
	shelves = {};
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("dashboard recommendations fallback", () => {
	test("cached empty recommendations keep the trending fallback when a refetch fails", () => {
		shelves = {
			dashboardRecommendations: shelf({ data: { items: [] }, isError: true, error: new Error("offline") }),
			trending: shelf({ data: { items: TRENDING_ITEMS } }),
		};
		const view = render(<DashboardRecommendations />);

		expect(view.getByText("Trending now")).toBeTruthy();
		expect(view.container.textContent).toContain("t6");
	});

	test("successful empty recommendations also use the trending fallback", () => {
		shelves = {
			dashboardRecommendations: shelf({ data: { items: [] } }),
			trending: shelf({ data: { items: TRENDING_ITEMS } }),
		};
		const view = render(<DashboardRecommendations />);

		expect(view.getByText("Trending now")).toBeTruthy();
		expect(view.container.textContent).toContain("t6");
	});

	test("a cold recommendations failure stays on the recommendations query without data", () => {
		shelves = {
			dashboardRecommendations: shelf({ isError: true, error: new Error("offline") }),
			trending: shelf({ data: { items: TRENDING_ITEMS } }),
		};
		const view = render(<DashboardRecommendations />);

		expect(view.getByText("For you")).toBeTruthy();
		expect(view.container.textContent).not.toContain("t6");
	});
});
