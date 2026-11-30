import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { BootstrapResponse, Permission } from "@reelvault/sdk";
import type { ReactNode } from "react";
import type { MediaSearchSortBar } from "@/pages/admin/media/components/media-search-sort-bar";
import type AdminMetadataPageType from "@/pages/admin/metadata/metadata-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * Bulk actions on the admin metadata and media lists are gated by the viewer's
 * server-owned permissions, never by a role derived in the browser. The metadata
 * page is rendered for an admin and for a regular viewer; the media refresh
 * control is checked with the permission the page passes to it. The bulk flows
 * themselves are untouched.
 */

ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { viewerKeys } = await import("@/client/utils/query-keys");

overwriteGetLocale(() => "en");

function TestLink({ children }: { children: ReactNode }) {
	return <span>{children}</span>;
}

function TestMetadataList() {
	return <div data-testid="metadata-list" />;
}

function TestMetadataStats() {
	return null;
}

let permissions: Permission[] = [];
let AdminMetadataPageComponent: typeof AdminMetadataPageType;
let MediaSearchSortBarComponent: typeof MediaSearchSortBar;

const noop = () => Promise.resolve();
const noopVoid = () => undefined;

beforeAll(async () => {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({
		...router,
		Link: TestLink,
		useNavigate: () => () => Promise.resolve(),
		useSearch: () => ({}),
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
						matchScore: 0.9,
						hasMissingTranslation: false,
					},
				],
				total: 1,
				totalPages: 1,
			},
			isLoading: false,
			isFetching: false,
			error: null,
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
	await mock.module("@/pages/admin/metadata/_components/metadata-browse-filters", () => ({ MetadataBrowseFilters: TestMetadataStats }));
	await mock.module("@/pages/admin/metadata/_components/metadata-filter-bar", () => ({
		MetadataFilterBar: TestMetadataStats,
		isAdminMetadataType: () => false,
		isAdminMetadataSort: () => false,
	}));

	({ default: AdminMetadataPageComponent } = await import("@/pages/admin/metadata/metadata-page"));
	({ MediaSearchSortBar: MediaSearchSortBarComponent } = await import("@/pages/admin/media/components/media-search-sort-bar"));
});

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function bootstrapFor(granted: Permission[]): BootstrapResponse {
	return {
		server: {
			version: "1.4.0",
			apiContractVersion: "1.4.0",
			minWebVersion: "1.4.0",
			status: "ok",
			capabilities: { trickplay: true, downloads: true },
		},
		setup: { required: false, tokenRequired: false, next: "/dashboard" },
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
			capabilities: { trickplay: true, downloads: true },
			profileSelectionRequired: false,
		},
		navigation: { admin: [], user: [], hidden: [], pluginPages: [] },
		preferences: null,
	};
}

function renderWithViewer(content: ReactNode) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(viewerKeys.bootstrap(), bootstrapFor(permissions));

	return render(<QueryClientProvider client={client}>{content}</QueryClientProvider>);
}

function renderMediaBar(canRefreshAll: boolean) {
	return render(
		<MediaSearchSortBarComponent
			viewMode="all"
			searchQuery=""
			onSearchChange={noopVoid}
			sortOption="updatedAt:desc"
			onSortChange={noopVoid}
			isRefreshingAll={false}
			canRefreshAll={canRefreshAll}
			onRefreshAll={noopVoid}
		/>,
	);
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

	test("a regular viewer sees no metadata bulk controls", () => {
		permissions = ["admin.access"];
		const view = renderWithViewer(<AdminMetadataPageComponent />);

		expect(view.queryByRole("button", { name: "Fetch missing images" })).toBeNull();
		expect(view.queryByRole("button", { name: "Delete orphaned metadata" })).toBeNull();
		expect(view.queryByRole("checkbox", { name: "Select all on this page" })).toBeNull();
	});
});

describe("media bulk actions", () => {
	test("media.manage shows the refresh control", () => {
		const view = renderMediaBar(true);
		expect(view.getByRole("button", { name: "Refresh all" })).toBeTruthy();
	});

	test("a viewer without media.manage has no refresh control", () => {
		const view = renderMediaBar(false);
		expect(view.queryByRole("button", { name: "Refresh all" })).toBeNull();
	});
});
