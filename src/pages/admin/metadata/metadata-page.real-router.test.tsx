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

function TestFilterBar(props: { searchQuery?: string; onSearchChange?: (value: string) => void }) {
	return (
		<input
			aria-label="metadata search"
			value={props.searchQuery ?? ""}
			onChange={(event) => props.onSearchChange?.(event.currentTarget.value)}
		/>
	);
}

function TestBrowseFilters() {
	return null;
}

let AdminMetadataPageComponent: typeof AdminMetadataPageType;

const noop = () => Promise.resolve();
const noopVoid = () => undefined;

/** Every debounced query handed to the data hook, in render order. */
const requests: Array<{ q: string }> = [];

beforeAll(async () => {
	const metadataHooks = await import("@/client/hooks/use-admin-metadata");
	await mock.module("@/client/hooks/use-admin-metadata", () => ({
		...metadataHooks,
		useAdminMetadata: (...args: unknown[]) => {
			requests.push({ q: typeof args[2] === "string" ? args[2] : "" });

			return {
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
			};
		},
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
	requests.length = 0;
});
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

const sleep = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});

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

	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/admin/metadata/?q=anna");
		const view = renderPage(router);
		await view.findByRole("checkbox", { name: "Select all on this page" });

		const attempts: unknown[] = [];
		const originalNavigate = router.navigate.bind(router);
		type NavigateFn = typeof router.navigate;
		router.navigate = ((...args: Parameters<NavigateFn>) => {
			attempts.push(args[0]);

			return originalNavigate(...args);
		}) as NavigateFn;
		const seen: string[] = [];
		router.subscribe("onResolved", () => seen.push(router.state.location.searchStr));
		const mark = seen.length;

		act(() => {
			router.history.push("/admin/metadata/?q=external");
		});

		// Priming check on macrotask ticks, still below the 500 ms debounce.
		for (let tick = 0; tick < 100 && requests.at(-1)?.q !== "external"; tick++) {
			await act(async () => {
				await sleep(0);
			});
		}
		const primedQ = requests.at(-1)?.q;

		await act(async () => {
			await sleep(600);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedQ).toBe("external");
	});

	test("ordinary typing still debounces into the URL with exactly one write-back", async () => {
		const router = createProbeRouter("/admin/metadata/");
		const view = renderPage(router);
		const input = await view.findByLabelText("metadata search");
		await act(async () => {
			await sleep(600);
		});

		const attempts: unknown[] = [];
		const originalNavigate = router.navigate.bind(router);
		type NavigateFn = typeof router.navigate;
		router.navigate = ((...args: Parameters<NavigateFn>) => {
			attempts.push(args[0]);

			return originalNavigate(...args);
		}) as NavigateFn;

		fireEvent.change(input, { target: { value: "typed" } });
		await act(async () => {
			await sleep(600);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.q).toBe("typed");
		expect(attempts).toHaveLength(1);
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
