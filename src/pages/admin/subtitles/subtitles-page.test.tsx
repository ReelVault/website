import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Deleting subtitles invalidates the list: when the refetch fails, the
 * cached rows (and the selection bar above them) must stay instead of being
 * swapped for the error screen.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

let listError: Error | null = null;
let listDataPresent = true;
let listRows: Array<{ id: string }> = [{ id: "subtitle-1" }];
let search: { page?: number; type?: "embedded" | "external"; language?: string; q?: string } = { page: 1 };
type SearchUpdater = (previous: Record<string, unknown>) => Record<string, unknown>;
const navigateCalls: Array<{ search: unknown }> = [];

function isSearchUpdater(value: unknown): value is SearchUpdater {
	return typeof value === "function";
}

await mockRouter({
	useNavigate: () => (options: { search: unknown }) => {
		navigateCalls.push(options);

		return Promise.resolve();
	},
	useSearch: () => search,
});

const subtitlesHooks = await import("@/client/hooks/use-admin-subtitles");
await mock.module("@/client/hooks/use-admin-subtitles", () => ({
	...subtitlesHooks,
	useAdminSubtitles: (_page: number, limit: number) =>
		limit === 1
			? { data: { data: [], total: 3, totalPages: 1 }, isLoading: false, error: null, refetch: () => Promise.resolve() }
			: {
					data: listDataPresent ? { data: listRows, total: listRows.length, totalPages: 1 } : undefined,
					isLoading: false,
					error: listError,
					refetch: () => Promise.resolve(),
				},
	useAdminSubtitleProviders: () => ({ data: [] }),
	useAdminDeleteSubtitle: () => ({ mutateAsync: () => Promise.resolve() }),
	useBulkDeleteSubtitles: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));
function SubtitleItemRowMock({ subtitle }: { subtitle: { id: string } }) {
	return <div>{subtitle.id}</div>;
}

await mock.module("@/pages/admin/subtitles/components/subtitle-item-row", () => ({
	SubtitleItemRow: SubtitleItemRowMock,
}));
await mock.module("@/pages/admin/subtitles/components/subtitle-providers-section", () => ({
	SubtitleProvidersSection: () => null,
}));
function LazyRenderMock({ children }: { children: () => React.ReactNode }) {
	return <>{children()}</>;
}

await mock.module("@/components/lazy-render", () => ({
	LazyRender: LazyRenderMock,
}));

const { default: AdminSubtitlesPage } = await import("@/pages/admin/subtitles/subtitles-page");

afterEach(() => {
	cleanup();
	listError = null;
	listDataPresent = true;
	listRows = [{ id: "subtitle-1" }];
	search = { page: 1 };
	navigateCalls.length = 0;
});
registerDomSuite(() => mock.restore());

describe("admin subtitles page", () => {
	test("a failed refetch with cached rows keeps the rows", () => {
		listError = new Error("refetch failed");
		const view = render(<AdminSubtitlesPage />);

		expect(view.getByText("subtitle-1")).toBeTruthy();
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("a failed read without cached data shows the error state", () => {
		listError = new Error("load failed");
		listDataPresent = false;
		const view = render(<AdminSubtitlesPage />);

		expect(view.getByText("Could not load data")).toBeTruthy();
		expect(view.queryByText("subtitle-1")).toBeNull();
	});
});

describe("admin subtitles empty states", () => {
	test("an unfiltered empty list says subtitles appear after scanning or fetching", () => {
		listRows = [];
		const view = render(<AdminSubtitlesPage />);

		expect(view.getByText("No subtitles")).toBeTruthy();
		expect(
			view.getByText("Subtitles will appear automatically after the library is scanned or they are fetched from providers."),
		).toBeTruthy();
		expect(view.queryByRole("button", { name: "Clear all" })).toBeNull();
	});

	test("a filtered empty list says the filters hid the subtitles and clears them", () => {
		listRows = [];
		search = { page: 1, type: "external", language: "en", q: "missing" };
		const view = render(<AdminSubtitlesPage />);

		expect(view.getByText("No subtitles match the filters.")).toBeTruthy();
		expect(
			view.queryByText("Subtitles will appear automatically after the library is scanned or they are fetched from providers."),
		).toBeNull();
		fireEvent.click(view.getByRole("button", { name: "Clear all" }));

		expect(navigateCalls).toHaveLength(1);
		const update = navigateCalls[0]?.search;
		expect(isSearchUpdater(update)).toBe(true);
		if (isSearchUpdater(update)) {
			expect(update({ page: 1, type: "external", language: "en", q: "missing" })).toEqual({
				page: undefined,
				type: undefined,
				language: undefined,
				q: undefined,
			});
		}
	});
});
