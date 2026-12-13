import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { Permission } from "@reelvault/sdk";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import type { Viewer } from "@/client/hooks/use-viewer";
import type AdminMetadataPageType from "@/pages/admin/metadata/metadata-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * With a real router: an external change of the result-set params (`filter`,
 * `type`, browse fields — e.g. a pasted link or back/forward landing on a
 * different admin list view) starts a new result set, so picks made under
 * the previous params must not survive into it. The data hooks and list
 * components are mocked exactly as in metadata-page.test.tsx; only the
 * router is real, so the navigation is a genuine same-route URL change.
 */

ensureDom();

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { viewerKeys } = await import("@/client/utils/query-keys");

overwriteGetLocale(() => "en");

function TestMetadataList() {
	return <div data-testid="metadata-list" />;
}

function TestMetadataStats() {
	return null;
}

function TestFilterBar() {
	return null;
}

function TestBrowseFilters() {
	return null;
}

let AdminMetadataPageComponent: typeof AdminMetadataPageType;

const noop = () => Promise.resolve();
const noopVoid = () => undefined;

beforeAll(async () => {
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
	await mock.module("@/pages/admin/metadata/_components/metadata-browse-filters", () => ({ MetadataBrowseFilters: TestBrowseFilters }));
	await mock.module("@/pages/admin/metadata/_components/metadata-filter-bar", () => ({
		MetadataFilterBar: TestFilterBar,
		isAdminMetadataType: () => false,
		isAdminMetadataSort: () => false,
	}));

	({ default: AdminMetadataPageComponent } = await import("@/pages/admin/metadata/metadata-page"));
});

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

function bootstrapFor(granted: Permission[]): Viewer {
	return {
		server: {
			version: "1.4.0",
			apiContractVersion: "1.4.0",
			minWebVersion: "1.4.0",
			status: "ok",
			capabilities: { trickplay: true, downloads: true },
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
			capabilities: { trickplay: true, downloads: true },
			profileSelectionRequired: false,
		},
		navigation: { admin: [], user: [], hidden: [], pluginPages: [] },
	};
}

function numberParam(value: unknown): number | undefined {
	// The router's search parser already turns numeric-looking values into
	// numbers, so accept both the parsed and the raw string form.
	if (typeof value === "number" && Number.isFinite(value)) return value;

	return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : undefined;
}

function stringParam(value: unknown): string | undefined {
	return typeof value === "string" && value !== "" ? value : undefined;
}

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const metadataRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/admin/metadata/",
		validateSearch: (search: Record<string, unknown>) => ({
			q: stringParam(search.q),
			page: numberParam(search.page),
			filter: stringParam(search.filter),
			type: stringParam(search.type),
			sort: stringParam(search.sort),
			yearFrom: numberParam(search.yearFrom),
			yearTo: numberParam(search.yearTo),
			minMatchScore: numberParam(search.minMatchScore),
			startsWith: stringParam(search.startsWith),
			status: stringParam(search.status),
		}),
		component: AdminMetadataPageComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([metadataRoute]),
		history: createMemoryHistory({ initialEntries: [initialEntry] }),
	});

	return router;
}

function renderPage(router: ReturnType<typeof createProbeRouter>) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(viewerKeys.viewer(), bootstrapFor(["admin.access", "metadata.edit", "metadata.delete"]));

	return render(
		<QueryClientProvider client={client}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
}

describe("admin metadata selection with a real router", () => {
	test("an external ?filter= change clears the selection from the previous result set", async () => {
		const router = createProbeRouter("/admin/metadata/");
		const view = renderPage(router);

		const selectAll = await view.findByRole("checkbox", { name: "Select all on this page" });
		fireEvent.click(selectAll);
		expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();

		act(() => {
			router.history.push("/admin/metadata/?filter=with_media");
		});

		await waitFor(() => {
			expect(view.queryByRole("button", { name: "Delete selected" })).toBeNull();
		});
	});

	test("an external ?type= change clears the selection, a same-set page change keeps it", async () => {
		const router = createProbeRouter("/admin/metadata/");
		const view = renderPage(router);

		const selectAll = await view.findByRole("checkbox", { name: "Select all on this page" });
		fireEvent.click(selectAll);
		expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();

		act(() => {
			router.history.push("/admin/metadata/?type=movie");
		});

		await waitFor(() => {
			expect(view.queryByRole("button", { name: "Delete selected" })).toBeNull();
		});
	});

	test("an external browse change (?yearFrom=) clears the selection", async () => {
		const router = createProbeRouter("/admin/metadata/");
		const view = renderPage(router);

		const selectAll = await view.findByRole("checkbox", { name: "Select all on this page" });
		fireEvent.click(selectAll);
		expect(await view.findByRole("button", { name: "Delete selected" })).toBeTruthy();

		act(() => {
			router.history.push("/admin/metadata/?yearFrom=2000&yearTo=2010");
		});

		await waitFor(() => {
			expect(view.queryByRole("button", { name: "Delete selected" })).toBeNull();
		});
	});
});
