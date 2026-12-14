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

let historyError: Error | null = null;
let historyHasData = true;

await mock.module("@/client/hooks/use-watched-history", () => ({
	useWatchedHistory: () => ({
		history: HISTORY_PAGE,
		total: 250,
		hasData: historyHasData,
		isLoading: false,
		error: historyError,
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

afterEach(() => {
	cleanup();
	historyError = null;
	historyHasData = true;
});
registerDomSuite(() => mock.restore());

describe("history page counter", () => {
	test("shows the server total instead of the newest page length", () => {
		const view = render(<HistoryPage />);

		expect(view.getByText("250 items in history")).toBeTruthy();
		expect(view.queryByText("100 items in history")).toBeNull();
	});

	// Coming back after the stale time and failing the refresh must keep the
	// cached list instead of swapping the page for the error screen.
	test("a failed refetch with cached history keeps the list", () => {
		historyError = new Error("refetch failed");
		const view = render(<HistoryPage />);

		expect(view.getByText("250 items in history")).toBeTruthy();
		expect(view.queryByText("Could not fetch history")).toBeNull();
	});

	test("a failed read without cached data shows the error state", () => {
		historyError = new Error("load failed");
		historyHasData = false;
		const view = render(<HistoryPage />);

		expect(view.getByText("Could not fetch history")).toBeTruthy();
		expect(view.queryByText("250 items in history")).toBeNull();
	});
});
