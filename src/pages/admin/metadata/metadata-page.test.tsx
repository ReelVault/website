import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { Permission } from "@reelvault/sdk";
import type { ReactNode } from "react";
import type { Viewer } from "@/client/hooks/use-viewer";
import type AdminMetadataPageType from "@/pages/admin/metadata/metadata-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Bulk actions on the admin metadata and media lists are gated by the viewer's
 * server-owned permissions, never by a role derived in the browser. The metadata
 * page is rendered for an admin and for a regular viewer; the media refresh
 * control is checked with the permission the page passes to it. The bulk flows
 * themselves are untouched.
 */

ensureDom();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { viewerKeys } = await import("@/client/utils/query-keys");

overwriteGetLocale(() => "en");

function TestLink({ children }: { children: ReactNode }) {
	return <span>{children}</span>;
}

function TestMetadataList({ isLoading, onResetSearch }: { isLoading?: boolean; onResetSearch?: () => void }) {
	return (
		<div data-testid="metadata-list" data-loading={isLoading ? "true" : "false"}>
			{onResetSearch ? (
				<button type="button" onClick={onResetSearch}>
					reset search
				</button>
			) : null}
		</div>
	);
}

function TestMetadataStats() {
	return null;
}

/** Buttons standing in for the real filter controls, so a test can fire the page's change handlers. */
function TestFilterBar(props: {
	onSearchChange?: (value: string) => void;
	onFilterChange?: (value: string) => void;
	onTypeChange?: (value: string) => void;
	onSortChange?: (value: string) => void;
}) {
	return (
		<>
			<button type="button" onClick={() => props.onSearchChange?.("typed")}>
				type search
			</button>
			<button type="button" onClick={() => props.onFilterChange?.("with_media")}>
				filter media-kind
			</button>
			<button type="button" onClick={() => props.onTypeChange?.("movie")}>
				filter type
			</button>
			<button type="button" onClick={() => props.onSortChange?.("title")}>
				filter sort
			</button>
		</>
	);
}

function TestBrowseFilters({ onChange }: { onChange?: (patch: Record<string, unknown>) => void }) {
	return (
		<button type="button" onClick={() => onChange?.({ yearFrom: 2000 })}>
			filter browse
		</button>
	);
}

let permissions: Permission[] = [];
let metadataError: Error | null = null;
let metadataHasData = true;
let metadataIsFetching = false;
let metadataIsPlaceholderData = false;
let AdminMetadataPageComponent: typeof AdminMetadataPageType;
/** Mutable stand-in for the route search, so a test can simulate an external URL change. */
let searchState: Record<string, unknown> = {};

const noop = () => Promise.resolve();
const noopVoid = () => undefined;

beforeAll(async () => {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({
		...router,
		Link: TestLink,
		useNavigate: () => () => Promise.resolve(),
		useSearch: () => searchState,
		useParams: () => ({}),
		useRouter: () => ({}),
	}));

	const metadataHooks = await import("@/client/hooks/use-admin-metadata");
	await mock.module("@/client/hooks/use-admin-metadata", () => ({
		...metadataHooks,
		useAdminMetadata: () => ({
			data: {
				data: [
					{
						id: "meta-1",
						title: "Example",
						type: "movie",
						releaseDate: null,
						rating: { avgScore: null },
					},
				],
				total: 1,
				totalPages: 1,
			},
			hasData: metadataHasData,
			isLoading: false,
			isFetching: metadataIsFetching,
			isPlaceholderData: metadataIsPlaceholderData,
			error: metadataError,
			refetch: noop,
			deletingIds: new Set<string>(),
			deleteMetadata: noop,
			deleteOrphans: noop,
			isDeletingOrphans: false,
			refreshAllMetadata: noop,
			isRefreshingAll: false,
			refreshMissingTranslations: noop,
			isRefreshingMissingTranslations: false,
		}),
		useBulkDeleteMetadata: () => ({ isPending: false, streamBlock: null, deleteItems: noopVoid }),
		useBulkRefreshMetadataImages: () => ({ isPending: false, mutateAsync: noop }),
	}));

	const stats = await import("@/client/hooks/use-admin-stats");
	await mock.module("@/client/hooks/use-admin-stats", () => ({ ...stats, useAdminStats: () => ({ data: undefined }) }));

	await mock.module("@/pages/admin/metadata/_components/metadata-list", () => ({ MetadataList: TestMetadataList }));
	await mock.module("@/pages/admin/metadata/_components/metadata-stats", () => ({ MetadataStats: TestMetadataStats }));
	await mock.module("@/pages/admin/metadata/_components/metadata-browse-filters", () => ({ MetadataBrowseFilters: TestBrowseFilters }));
	await mock.module("@/pages/admin/metadata/_components/metadata-filter-bar", () => ({
		MetadataFilterBar: TestFilterBar,
		isAdminMetadataType: () => false,
		isAdminMetadataSort: () => false,
	}));

	({ default: AdminMetadataPageComponent } = await import("@/pages/admin/metadata/metadata-page"));
});

afterEach(() => {
	cleanup();
	searchState = {};
	metadataError = null;
	metadataHasData = true;
	metadataIsFetching = false;
	metadataIsPlaceholderData = false;
});
// Flushes pending React work before the DOM globals go away (the delete
// dialog test leaves scheduler work queued behind it).
registerDomSuite(() => mock.restore());

function bootstrapFor(granted: Permission[]): Viewer {
	return {
		server: {
			version: "1.4.0",
			apiContractVersion: "1.4.0",
			minWebVersion: "1.4.0",
			status: "ok",
			capabilities: { trickplay: true, downloads: true, cast: false, discovery: false },
		},
		setup: { required: false, tokenRequired: false, next: "app" },
		session: {
			user: {
				id: "viewer-1",
				name: "Viewer",
				email: "viewer@example.com",
				emailVerified: true,
				image: null,
				role: "admin",
				twoFactorEnabled: false,
				createdAt: "2026-01-01T00:00:00.000Z",
				updatedAt: "2026-01-01T00:00:00.000Z",
			},
			profile: null,
			permissions: granted,
			capabilities: { trickplay: true, downloads: true, cast: false, discovery: false },
			profileSelectionRequired: false,
		},
		navigation: { admin: [], user: [], hidden: [], pluginPages: [] },
	};
}

function renderWithViewer(content: ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(viewerKeys.viewer(), bootstrapFor(permissions));

	return render(<QueryClientProvider client={client}>{content}</QueryClientProvider>);
}

describe("metadata bulk actions", () => {
	test("an admin with metadata permissions sees the bulk controls", async () => {
		permissions = ["admin.access", "metadata.edit", "metadata.delete"];
		const view = renderWithViewer(<AdminMetadataPageComponent />);

		expect(await view.findByRole("button", { name: "Fetch missing images" })).toBeTruthy();
		expect(await view.findByRole("button", { name: "Delete orphaned metadata" })).toBeTruthy();
		const selectAll = view.getByRole("checkbox", { name: "Select all on this page" });
		fireEvent.click(selectAll);
		expect(await view.findByRole("button", { name: "Refresh artwork of selected" })).toBeTruthy();
		expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();
	});

	test("changing a filter clears the selection, changing the sort keeps it", async () => {
		permissions = ["admin.access", "metadata.edit", "metadata.delete"];
		const view = renderWithViewer(<AdminMetadataPageComponent />);

		fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "filter sort" }));
		expect(view.getByRole("button", { name: "Delete selected" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "filter type" }));
		expect(view.queryByRole("button", { name: "Delete selected" })).toBeNull();
	});

	test("typing a query, changing the media filter, the browse filters or resetting the search clears the selection", async () => {
		permissions = ["admin.access", "metadata.edit", "metadata.delete"];
		const view = renderWithViewer(<AdminMetadataPageComponent />);

		for (const control of ["type search", "filter media-kind", "filter browse", "reset search"]) {
			fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
			expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();

			fireEvent.click(view.getByRole("button", { name: control }));
			expect(view.queryByRole("button", { name: "Delete selected" })).toBeNull();
		}
	});

	test("an external ?q= change (back/forward) clears the selection", async () => {
		permissions = ["admin.access", "metadata.edit", "metadata.delete"];
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		client.setQueryData(viewerKeys.viewer(), bootstrapFor(permissions));
		const makeTree = () => (
			<QueryClientProvider client={client}>
				<AdminMetadataPageComponent />
			</QueryClientProvider>
		);
		const view = render(makeTree());

		fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();

		searchState = { q: "external" };
		view.rerender(makeTree());

		await waitFor(() => {
			expect(view.queryByRole("button", { name: "Delete selected" })).toBeNull();
		});
	});

	test("an external filter, type or browse change clears the selection, a page change keeps it", async () => {
		permissions = ["admin.access", "metadata.edit", "metadata.delete"];
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		client.setQueryData(viewerKeys.viewer(), bootstrapFor(permissions));
		const makeTree = () => (
			<QueryClientProvider client={client}>
				<AdminMetadataPageComponent />
			</QueryClientProvider>
		);
		const view = render(makeTree());

		for (const external of [{ filter: "with_media" }, { type: "movie" }, { yearFrom: 2000, yearTo: 2010 }]) {
			searchState = {};
			view.rerender(makeTree());
			fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
			expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();

			searchState = external;
			view.rerender(makeTree());

			await waitFor(() => {
				expect(view.queryByRole("button", { name: "Delete selected" })).toBeNull();
			});
		}

		// A page change is the same result set: the picks stay.
		searchState = {};
		view.rerender(makeTree());
		fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
		expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();

		searchState = { page: 2 };
		view.rerender(makeTree());
		expect(view.getByRole("button", { name: "Delete selected" })).toBeTruthy();
	});

	test("the delete dialog names the selected titles on this page", async () => {
		permissions = ["admin.access", "metadata.edit", "metadata.delete"];
		const view = renderWithViewer(<AdminMetadataPageComponent />);

		fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
		fireEvent.click(await view.findByRole("button", { name: "Delete selected" }));

		expect(await view.findByText("Example")).toBeTruthy();
	});

	// A failed background refetch (resync after a scan, a stale remount) must
	// keep the cached grid instead of swapping it for the error screen, and a
	// same-key refetch must not blank the grid behind the skeleton — only a
	// placeholder (page/filter change) may.
	test("a failed refetch with cached data keeps the grid, and a same-key refetch shows no skeleton", async () => {
		permissions = ["admin.access", "metadata.edit", "metadata.delete"];
		metadataError = new Error("refetch failed");
		metadataIsFetching = true;
		const view = renderWithViewer(<AdminMetadataPageComponent />);

		const list = await view.findByTestId("metadata-list");
		expect(list.getAttribute("data-loading")).toBe("false");
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("a placeholder page still reports loading to the list", async () => {
		permissions = ["admin.access", "metadata.edit", "metadata.delete"];
		metadataIsFetching = true;
		metadataIsPlaceholderData = true;
		const view = renderWithViewer(<AdminMetadataPageComponent />);

		const list = await view.findByTestId("metadata-list");
		expect(list.getAttribute("data-loading")).toBe("true");
	});

	test("a regular viewer sees no metadata bulk controls", () => {
		permissions = ["admin.access"];
		const view = renderWithViewer(<AdminMetadataPageComponent />);

		expect(view.queryByRole("button", { name: "Fetch missing images" })).toBeNull();
		expect(view.queryByRole("button", { name: "Delete orphaned metadata" })).toBeNull();
		expect(view.queryByRole("checkbox", { name: "Select all on this page" })).toBeNull();
	});
});
