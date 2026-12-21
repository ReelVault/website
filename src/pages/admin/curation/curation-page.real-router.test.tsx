import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { CurationFinding } from "@reelvault/sdk/client";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";

import type AdminCurationPageType from "@/pages/admin/curation/curation-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { curationSearchValidator } from "@/types/search-params";

/**
 * With a real router: an external change of `?q=` must resync the curation
 * search input and prime the findings request at once, without the
 * debounced write-back first reverting the URL to the previous query (the
 * admin twin of the web-browse resync fix). The data hooks are mocked; the
 * captured request is the observable results side, navigate attempts and
 * resolved URLs the URL side.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const requests: Array<{ q: string }> = [];
const noop = () => Promise.resolve();
const noopVoid = () => undefined;

let AdminCurationPageComponent: typeof AdminCurationPageType;

const finding = { libraryId: "lib-1", source: "scan", filePath: "/media/movie.mkv" } as unknown as CurationFinding;

const NEXT_PAGE_NAME = /next page/i;

function TestCurationFindingsList({ items, onToggle }: { items: CurationFinding[]; onToggle: (finding: CurationFinding) => void }) {
	return (
		<button
			type="button"
			onClick={() => {
				const first = items[0];
				if (first) onToggle(first);
			}}
		>
			toggle first finding
		</button>
	);
}

function TestCurationFilterBar(props: {
	filters: { q?: string };
	onChange: (patch: { q?: string; status?: string }) => void;
	onReset: () => void;
}) {
	return (
		<>
			<input
				aria-label="curation search"
				value={props.filters.q ?? ""}
				onChange={(event) => props.onChange({ q: event.currentTarget.value })}
			/>
			<button type="button" onClick={() => props.onChange({ status: "ignored" })}>
				change status filter
			</button>
			<button type="button" onClick={props.onReset}>
				reset filters
			</button>
		</>
	);
}

beforeAll(async () => {
	const curationHooks = await import("@/client/hooks/use-admin-curation");
	await mock.module("@/client/hooks/use-admin-curation", () => ({
		...curationHooks,
		useCurationFindings: (filters: { q?: string }) => {
			requests.push({ q: filters.q ?? "" });

			return { data: { data: [finding], totalPages: 2 }, isLoading: false, isError: false, error: null, refetch: noop };
		},
		useCurationBlock: () => ({ blockMutation: { mutateAsync: noop, isPending: false } }),
		useCurationIgnore: () => ({ ignoreMutation: { mutateAsync: noop, isPending: false } }),
		useCurationRuns: () => ({
			isRunning: false,
			progressPercent: null,
			auditMutation: { mutate: noopVoid },
			decodeCheckMutation: { mutate: noopVoid },
		}),
	}));

	const libraryHooks = await import("@/client/hooks/use-libraries");
	await mock.module("@/client/hooks/use-libraries", () => ({
		...libraryHooks,
		useAdminLibraries: () => ({ libraries: [] }),
	}));

	await mock.module("@/pages/admin/curation/components/curation-filter-bar", () => ({
		CurationFilterBar: TestCurationFilterBar,
	}));
	await mock.module("@/pages/admin/curation/components/curation-findings-list", () => ({
		CurationFindingsList: TestCurationFindingsList,
	}));
	await mock.module("@/pages/admin/curation/components/curation-import-panel", () => ({ CurationImportPanel: () => null }));
	await mock.module("@/pages/admin/curation/components/curation-match-panel", () => ({ CurationMatchPanel: () => null }));
	await mock.module("@/pages/admin/curation/components/curation-result-list", () => ({ CurationResultList: () => null }));

	({ default: AdminCurationPageComponent } = await import("@/pages/admin/curation/curation-page"));
});

afterEach(() => {
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => mock.restore());

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const curationRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/admin/curation",
		validateSearch: curationSearchValidator,
		component: AdminCurationPageComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([curationRoute]),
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

async function selectFirstFinding(view: Awaited<ReturnType<typeof render>>) {
	fireEvent.click(await view.findByRole("button", { name: "toggle first finding" }));
	expect(view.getByText("1 selected")).toBeTruthy();
}

describe("admin curation page ?q= resync (real router)", () => {
	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/admin/curation?q=anna");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("curation search");
		const { attempts, seen, mark } = track(router);

		act(() => {
			router.history.push("/admin/curation?q=external");
		});

		for (let tick = 0; tick < 80 && requests.at(-1)?.q !== "external"; tick++) {
			await act(async () => {
				await sleep(0);
			});
		}
		const primedQ = requests.at(-1)?.q;

		await act(async () => {
			await sleep(500);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedQ).toBe("external");
	});

	test("ordinary typing still debounces into the URL with exactly one write-back", async () => {
		const router = createProbeRouter("/admin/curation");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByLabelText("curation search");
		await act(async () => {
			await sleep(500);
		});
		const { attempts } = track(router);

		fireEvent.change(input, { target: { value: "typed" } });
		await act(async () => {
			await sleep(500);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.q).toBe("typed");
		expect(attempts).toHaveLength(1);
	});

	test("the search input follows an external ?q= change", async () => {
		const router = createProbeRouter("/admin/curation?q=anna");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByLabelText("curation search");

		act(() => {
			router.history.push("/admin/curation?q=external");
		});

		await waitFor(() => expect((input as HTMLInputElement).value).toBe("external"));
	});
});

describe("admin curation page selection clearing (real router)", () => {
	test("typing in the search clears the selection in the event, before the debounce settles", async () => {
		const router = createProbeRouter("/admin/curation");
		const view = render(<RouterProvider router={router} />);
		const input = await view.findByLabelText("curation search");
		await selectFirstFinding(view);

		fireEvent.change(input, { target: { value: "new" } });

		expect(view.queryByText("1 selected")).toBeNull();
		expect(view.getByText("0 selected")).toBeTruthy();
	});

	test("a filter change clears the selection", async () => {
		const router = createProbeRouter("/admin/curation");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("curation search");
		await selectFirstFinding(view);

		fireEvent.click(view.getByRole("button", { name: "change status filter" }));

		expect(view.queryByText("1 selected")).toBeNull();
		expect(router.state.location.searchStr).toContain("status=ignored");
	});

	test("resetting the filters clears the selection", async () => {
		const router = createProbeRouter("/admin/curation?status=ignored");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("curation search");
		await selectFirstFinding(view);

		fireEvent.click(view.getByRole("button", { name: "reset filters" }));

		expect(view.queryByText("1 selected")).toBeNull();
		expect(router.state.location.searchStr).toBe("");
	});

	test("an external ?q= change clears the selection", async () => {
		const router = createProbeRouter("/admin/curation?q=anna");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("curation search");
		await selectFirstFinding(view);

		act(() => {
			router.history.push("/admin/curation?q=external");
		});

		await waitFor(() => {
			expect(router.state.location.searchStr).toContain("q=external");
		});
		await waitFor(() => expect(view.queryByText("1 selected")).toBeNull());
	});

	test("an external filter change clears the selection", async () => {
		const router = createProbeRouter("/admin/curation");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("curation search");
		await selectFirstFinding(view);

		act(() => {
			router.history.push("/admin/curation?status=ignored");
		});

		await waitFor(() => {
			expect(router.state.location.searchStr).toContain("status=ignored");
		});
		await waitFor(() => expect(view.queryByText("1 selected")).toBeNull());
	});

	test("a page change keeps the selection", async () => {
		const router = createProbeRouter("/admin/curation");
		const view = render(<RouterProvider router={router} />);
		await view.findByLabelText("curation search");
		await selectFirstFinding(view);

		fireEvent.click(await view.findByRole("button", { name: NEXT_PAGE_NAME }));

		expect(router.state.location.searchStr).toContain("page=2");
		expect(view.getByText("1 selected")).toBeTruthy();
	});
});
