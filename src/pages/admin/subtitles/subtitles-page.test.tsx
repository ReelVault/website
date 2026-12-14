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

const { cleanup, render } = await import("@testing-library/react");

let listError: Error | null = null;
let listDataPresent = true;

await mockRouter({
	useNavigate: () => () => Promise.resolve(),
	useSearch: () => ({ page: 1 }),
});

const subtitlesHooks = await import("@/client/hooks/use-admin-subtitles");
await mock.module("@/client/hooks/use-admin-subtitles", () => ({
	...subtitlesHooks,
	useAdminSubtitles: (_page: number, limit: number) =>
		limit === 1
			? { data: { data: [], total: 3, totalPages: 1 }, isLoading: false, error: null, refetch: () => Promise.resolve() }
			: {
					data: listDataPresent ? { data: [{ id: "subtitle-1" }], total: 1, totalPages: 1 } : undefined,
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
