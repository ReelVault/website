import { afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";

import type AdminAuditPageType from "@/pages/admin/audit/audit-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * With a real router: an external change of the audit text filters (`?q=`,
 * `?ipAddress=`, `?requestId=`) must resync the local inputs without the
 * debounced write-back first reverting the URL — per field, since the
 * three text filters resync independently (the admin twin of the
 * web-browse resync fix). The fetch follows the URL, so the observable
 * contract is the URL side: zero write-back navigate attempts and no
 * resolved URL carrying the previous values after the external push.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const noop = () => Promise.resolve();

function renderPage(router: ReturnType<typeof createProbeRouter>) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return render(
		<QueryClientProvider client={client}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
}

let AdminAuditPageComponent: typeof AdminAuditPageType;

const exportCalls: Array<Record<string, unknown> | undefined> = [];
const clickedDownloads: string[] = [];
let clickSpy: { mockRestore: () => void } | undefined;
const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");

beforeEach(() => {
	exportCalls.length = 0;
	clickedDownloads.length = 0;
	Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: () => "blob:audit-export" });
	Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
	clickSpy = spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
		clickedDownloads.push(this.download);
	});
});

beforeAll(async () => {
	await mockClientResource({
		admin: {
			logs: {
				exportAudit: (query?: Record<string, unknown>) => {
					exportCalls.push(query);

					return Promise.resolve(new Response("audit-rows"));
				},
			},
		},
	});

	const auditHooks = await import("@/client/hooks/use-admin-audit");
	await mock.module("@/client/hooks/use-admin-audit", () => ({
		...auditHooks,
		useAdminAudit: () => ({
			entries: [],
			total: 0,
			totalPages: 1,
			isLoading: false,
			isFetching: false,
			error: null,
			refetch: noop,
		}),
		useAdminAuditOptions: () => ({ data: { resourceTypes: [], actors: [] } }),
	}));

	({ default: AdminAuditPageComponent } = await import("@/pages/admin/audit/audit-page"));
});

afterEach(() => {
	clickSpy?.mockRestore();
	cleanup();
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

function numberParam(value: unknown): number | undefined {
	if (typeof value === "number" && Number.isFinite(value)) return value;

	return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : undefined;
}

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const auditRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/admin/audit",
		validateSearch: (search: Record<string, unknown>) => ({
			action: stringParam(search.action),
			resourceType: stringParam(search.resourceType),
			actorUserId: stringParam(search.actorUserId),
			ipAddress: stringParam(search.ipAddress),
			requestId: stringParam(search.requestId),
			q: stringParam(search.q),
			from: stringParam(search.from),
			to: stringParam(search.to),
			page: numberParam(search.page),
		}),
		component: AdminAuditPageComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([auditRoute]),
		history: createMemoryHistory({ initialEntries: [initialEntry] }),
	});

	return router;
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

describe("admin audit page text-filter resync (real router)", () => {
	test("the three text filters are named by their labels, not only their placeholders", async () => {
		const router = createProbeRouter("/admin/audit");
		const view = renderPage(router);

		expect(await view.findByLabelText("Resource ID or summary")).toBeTruthy();
		expect(view.getByLabelText("IP address")).toBeTruthy();
		expect(view.getByLabelText("Request ID")).toBeTruthy();
		expect(view.getByRole("group", { name: "Action" })).toBeTruthy();
	});

	test("an external ?ipAddress= change resyncs the input and is never written back over", async () => {
		const router = createProbeRouter("/admin/audit?q=anna&ipAddress=1.1.1.1");
		const view = renderPage(router);
		const ipInput = await view.findByPlaceholderText("IP address");
		await act(async () => {
			await sleep(500);
		});
		const { attempts, seen, mark } = track(router);

		act(() => {
			router.history.push("/admin/audit?q=anna&ipAddress=2.2.2.2");
		});

		await waitFor(() => expect((ipInput as HTMLInputElement).value).toBe("2.2.2.2"));
		await act(async () => {
			await sleep(500);
		});

		expect(router.state.location.searchStr).toContain("ipAddress=2.2.2.2");
		expect(seen.slice(mark).some((entry) => entry.includes("1.1.1.1"))).toBe(false);
		expect(attempts).toEqual([]);
	});

	test("an external change of all three text filters resyncs every input without any revert", async () => {
		const router = createProbeRouter("/admin/audit?q=anna&ipAddress=1.1.1.1&requestId=req-1");
		const view = renderPage(router);
		const queryInput = await view.findByPlaceholderText("Resource ID or summary");
		const ipInput = await view.findByPlaceholderText("IP address");
		const requestInput = await view.findByPlaceholderText("Request ID");
		await act(async () => {
			await sleep(500);
		});
		const { attempts, seen, mark } = track(router);

		act(() => {
			router.history.push("/admin/audit?q=external&ipAddress=2.2.2.2&requestId=req-2");
		});

		await waitFor(() => {
			expect((queryInput as HTMLInputElement).value).toBe("external");
			expect((ipInput as HTMLInputElement).value).toBe("2.2.2.2");
			expect((requestInput as HTMLInputElement).value).toBe("req-2");
		});
		await act(async () => {
			await sleep(500);
		});

		const resolved = seen.slice(mark);
		expect(resolved.some((entry) => entry.includes("q=anna"))).toBe(false);
		expect(resolved.some((entry) => entry.includes("1.1.1.1"))).toBe(false);
		expect(resolved.some((entry) => entry.includes("req-1"))).toBe(false);
		expect(attempts).toEqual([]);
		expect(router.state.location.searchStr).toContain("q=external");
		expect(router.state.location.searchStr).toContain("ipAddress=2.2.2.2");
		expect(router.state.location.searchStr).toContain("requestId=req-2");
	});

	test("typing in one text filter still debounces into the URL with exactly one write-back", async () => {
		const router = createProbeRouter("/admin/audit");
		const view = renderPage(router);
		const ipInput = await view.findByPlaceholderText("IP address");
		await act(async () => {
			await sleep(500);
		});
		const { attempts } = track(router);

		fireEvent.change(ipInput, { target: { value: "9.9.9.9" } });
		await act(async () => {
			await sleep(500);
		});

		expect(router.state.location.searchStr).toContain("ipAddress=9.9.9.9");
		expect(attempts).toHaveLength(1);
	});

	test("exports the current filters through the SDK raw audit export", async () => {
		const router = createProbeRouter("/admin/audit?action=create&resourceType=media&actorUserId=user-1&q=anna");
		const view = renderPage(router);
		const exportButton = await view.findByRole("button", { name: "Export JSON" });

		fireEvent.click(exportButton);

		await waitFor(() => expect(clickedDownloads).toEqual(["audit-export.jsonl"]));
		expect(exportCalls).toEqual([{ action: "create", resourceType: "media", actorUserId: "user-1", q: "anna", format: "jsonl" }]);
	});
});
