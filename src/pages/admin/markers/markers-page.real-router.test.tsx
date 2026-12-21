import { afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type AdminMediaMarkersPageType from "@/pages/admin/markers/markers-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * With a real router: an external change of `?q=` must resync the markers
 * search input and prime the data request at once, without the debounced
 * write-back first reverting the URL to the previous query (the same class
 * as media/curation, fixed there in `15aaf9c`). The data hooks are mocked;
 * the captured request is the observable results side, navigate attempts and
 * resolved URLs the URL side. The known-dead `media-markers:changed`
 * listener is mocked out at the hook module — replacing it is a separate
 * cross-repo follow-up, not part of this resync fix.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");

const requests: Array<{ q: string }> = [];
const noop = () => Promise.resolve();
const noopVoid = () => undefined;

let AdminMediaMarkersPageComponent: typeof AdminMediaMarkersPageType;

const markerExportCalls: Array<Record<string, unknown> | undefined> = [];
const clickedDownloads: string[] = [];
let clickSpy: { mockRestore: () => void } | undefined;
const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");

beforeEach(() => {
	markerExportCalls.length = 0;
	clickedDownloads.length = 0;
	Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: () => "blob:markers-export" });
	Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
	clickSpy = spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
		clickedDownloads.push(this.download);
	});
});

function TestMarkerFilterBar(props: { search?: string; onSearchChange?: (value: string) => void; onExport?: () => void }) {
	return (
		<div>
			<input
				aria-label="markers search"
				value={props.search ?? ""}
				onChange={(event) => props.onSearchChange?.(event.currentTarget.value)}
			/>
			<button type="button" onClick={() => props.onExport?.()}>
				Export markers
			</button>
		</div>
	);
}

function TestAdminPageHeader(props: { title?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
	return (
		<div>
			{props.title}
			{props.actions}
			{props.children}
		</div>
	);
}

beforeAll(async () => {
	await mockClientResource({
		media: {
			exportMarkers: (query?: Record<string, unknown>) => {
				markerExportCalls.push(query);

				return Promise.resolve(new Response("marker-rows"));
			},
		},
	});

	const markerHooks = await import("@/client/hooks/use-admin-markers");
	await mock.module("@/client/hooks/use-admin-markers", () => ({
		...markerHooks,
		useAdminMediaMarkers: (filters: { q?: string }) => {
			requests.push({ q: filters.q ?? "" });

			return {
				data: { data: [], total: 0, page: 1, totalPages: 1, limit: 50 },
				isLoading: false,
				isFetching: false,
				isError: false,
				error: null,
				refetch: noop,
			};
		},
		useImportAdminMarkers: () => ({ mutateAsync: noop, isPending: false }),
	}));

	const statsHooks = await import("@/client/hooks/use-admin-stats");
	await mock.module("@/client/hooks/use-admin-stats", () => ({ ...statsHooks, useAdminStats: () => ({ data: undefined }) }));

	await mock.module("@/client/hooks/use-realtime", () => ({ useRealtimeEvent: noopVoid }));

	await mock.module("@/pages/admin/admin-ui", () => ({ AdminPageHeader: TestAdminPageHeader }));

	await mock.module("@/pages/admin/markers/components/marker-filter-bar", () => ({ MarkerFilterBar: TestMarkerFilterBar }));
	await mock.module("@/pages/admin/markers/components/marker-stats", () => ({ MarkerStats: () => null }));
	await mock.module("@/pages/admin/markers/sections/marker-list-section", () => ({ MarkerListSection: () => null }));
	await mock.module("@/pages/admin/markers/hooks/use-marker-operations", () => ({
		useMarkerOperations: () => ({ handleDeleteMarker: noopVoid }),
	}));

	({ default: AdminMediaMarkersPageComponent } = await import("@/pages/admin/markers/markers-page"));
});

afterEach(() => {
	clickSpy?.mockRestore();
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => {
	if (originalCreateObjectURL) Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
	else Reflect.deleteProperty(URL, "createObjectURL");
	if (originalRevokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectURL);
	else Reflect.deleteProperty(URL, "revokeObjectURL");
	mock.restore();
});

function stringParam(value: unknown): string | undefined {
	return typeof value === "string" && value !== "" ? value : undefined;
}

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const markersRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/admin/markers/",
		validateSearch: (search: Record<string, unknown>) => ({
			q: stringParam(search.q),
			type: stringParam(search.type),
			source: stringParam(search.source),
		}),
		component: AdminMediaMarkersPageComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([markersRoute]),
		history: createMemoryHistory({ initialEntries: [initialEntry] }),
	});

	return router;
}

function renderPage(router: ReturnType<typeof createProbeRouter>) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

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

function track(router: ReturnType<typeof createProbeRouter>) {
	const attempts: unknown[] = [];
	const originalNavigate = router.navigate.bind(router);
	type NavigateFn = typeof router.navigate;
	router.navigate = ((...args: Parameters<NavigateFn>) => {
		attempts.push(args[0]);

		return originalNavigate(...args);
	}) as NavigateFn;
	const seen: string[] = [];
	router.subscribe("onResolved", () => seen.push(router.state.location.searchStr));

	return { attempts, seen, mark: seen.length };
}

describe("admin markers page ?q= resync (real router)", () => {
	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/admin/markers/?q=anna");
		const view = renderPage(router);
		await view.findByLabelText("markers search");
		const { attempts, seen, mark } = track(router);

		act(() => {
			router.history.push("/admin/markers/?q=external");
		});

		for (let tick = 0; tick < 100 && requests.at(-1)?.q !== "external"; tick++) {
			await act(async () => {
				await sleep(0);
			});
		}
		const primedQ = requests.at(-1)?.q;

		await act(async () => {
			await sleep(400);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedQ).toBe("external");
	});

	test("ordinary typing still debounces into the URL with exactly one write-back", async () => {
		const router = createProbeRouter("/admin/markers/");
		const view = renderPage(router);
		const input = await view.findByLabelText("markers search");
		await act(async () => {
			await sleep(400);
		});
		const { attempts } = track(router);

		fireEvent.change(input, { target: { value: "typed" } });
		await act(async () => {
			await sleep(400);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.q).toBe("typed");
		expect(attempts).toHaveLength(1);
	});

	test("exports the current filters through the SDK raw marker export", async () => {
		const router = createProbeRouter("/admin/markers/?q=anna&type=intro&source=manual");
		const view = renderPage(router);
		const exportButton = await view.findByRole("button", { name: "Export markers" });

		fireEvent.click(exportButton);

		await waitFor(() => expect(clickedDownloads).toEqual(["markers.ndjson"]));
		expect(markerExportCalls).toEqual([{ type: "intro", source: "manual", q: "anna" }]);
	});

	test("the search input follows an external ?q= change", async () => {
		const router = createProbeRouter("/admin/markers/?q=anna");
		const view = renderPage(router);
		const input = await view.findByLabelText("markers search");

		act(() => {
			router.history.push("/admin/markers/?q=external");
		});

		await waitFor(() => expect((input as HTMLInputElement).value).toBe("external"));
	});
});
