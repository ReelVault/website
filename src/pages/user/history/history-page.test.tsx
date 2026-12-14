import { afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The section counter is the server's history total, not the length of the
 * newest page the hook happened to read: with 250 watched titles and a
 * 100-item page, the page must say 250.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");

const HISTORY_PAGE = Array.from({ length: 100 }, (_, index) => ({ id: `history-${index + 1}` }));
const fetchNextPage = mock(() => Promise.resolve());

await mock.module("@/client/hooks/use-watched-history", () => ({
	useWatchedHistory: () => ({
		history: HISTORY_PAGE,
		total: 250,
		isLoading: false,
		error: null,
		refetch: () => Promise.resolve(),
		hasNextPage: true,
		isFetchingNextPage: false,
		fetchNextPage,
		clearHistory: () => Promise.resolve(),
		isClearing: false,
	}),
}));

await mock.module("@/pages/user/history/components/history-card", () => ({
	HistoryCard: () => null,
}));

await mock.module("@/pages/user/history/components/history-export-section", () => ({
	HistoryExportSection: () => null,
}));

const { default: HistoryPage } = await import("@/pages/user/history/history-page");

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

describe("history page counter", () => {
	test("shows the server total instead of the newest page length", () => {
		const view = render(<HistoryPage />);

		expect(view.getByText("250 items in history")).toBeTruthy();
		expect(view.queryByText("100 items in history")).toBeNull();
	});

	test("loads the next page on demand instead of stopping at the first page", () => {
		fetchNextPage.mockClear();
		const view = render(<HistoryPage />);

		act(() => {
			fireEvent.click(view.getByRole("button", { name: "Load more history" }));
		});

		expect(fetchNextPage).toHaveBeenCalledTimes(1);
	});
});
