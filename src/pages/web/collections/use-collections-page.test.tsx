import { afterEach, describe, expect, mock, test } from "bun:test";

import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";

import { validateCollectionsSearch } from "@/routes/-collections-search";
import { ensureDom, registerDomSuite, unregisterDom } from "@/test-utils/register-dom";

/**
 * With a real router: the URL owns `?q=`. An external change (back/forward, a
 * pasted link) and the page's own clearFilters adopt the input and prime the
 * data request immediately, and typing navigates at once while only the
 * debounced URL value feeds the request. The data hook is mocked; its
 * captured request is the observable "results" side, the memory history is
 * the URL side.
 */

ensureDom();

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const requests: Array<{ q?: string }> = [];

await mock.module("@/client/hooks/use-collections", () => ({
	useCollections: (search: { q?: string }) => {
		requests.push({ q: search.q });

		return { data: [], isLoading: false, isError: false, refetch: () => Promise.resolve() };
	},
}));

const { useCollectionsPage } = await import("@/pages/web/collections/use-collections-page");

afterEach(() => {
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => {
	mock.restore();
	unregisterDom();
});

function Probe() {
	const { actions, filters } = useCollectionsPage();

	return (
		<div>
			<span data-testid="input-q">{filters.q}</span>
			<button type="button" onClick={() => actions.setQuery("typed")}>
				type query
			</button>
			<button type="button" onClick={() => actions.clearFilters()}>
				clear filters
			</button>
		</div>
	);
}

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const webLayoutRoute = createRoute({ id: "_web", getParentRoute: () => rootRoute, component: () => <Outlet /> });
	const collectionsRoute = createRoute({
		getParentRoute: () => webLayoutRoute,
		path: "/collections/",
		validateSearch: validateCollectionsSearch,
		component: Probe,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([webLayoutRoute.addChildren([collectionsRoute])]),
		history: createMemoryHistory({ initialEntries: [initialEntry] }),
	});

	return router;
}

const sleep = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});

/** Records every resolved URL search string, in order. */
function trackSearches(router: ReturnType<typeof createProbeRouter>) {
	const seen: string[] = [];
	router.subscribe("onResolved", () => seen.push(router.state.location.searchStr));

	return seen;
}

/**
 * Counts navigate *attempts* (the hook's typing navigate goes through
 * `router.navigate`); committed URLs alone would hide attempts that a later
 * navigation coalesces away before they land.
 */
function trackNavigateAttempts(router: ReturnType<typeof createProbeRouter>) {
	const attempts: unknown[] = [];
	const original = router.navigate.bind(router);
	type NavigateFn = typeof router.navigate;
	router.navigate = ((...args: Parameters<NavigateFn>) => {
		attempts.push(args[0]);
		return original(...args);
	}) as NavigateFn;

	return attempts;
}

async function renderSettled(router: ReturnType<typeof createProbeRouter>, settledQ: string) {
	const view = render(<RouterProvider router={router} />);
	await waitFor(() => expect(view.getByTestId("input-q").textContent).toBe(settledQ));
	// Let the 300 ms debounce settle so the debounced URL value is current.
	await act(async () => {
		await sleep(400);
	});

	return view;
}

describe("useCollectionsPage URL resync (real router)", () => {
	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/collections/?q=anna");
		const view = await renderSettled(router, "anna");
		const seen = trackSearches(router);
		const attempts = trackNavigateAttempts(router);
		const mark = seen.length;

		act(() => {
			router.history.push("/collections/?q=external");
		});

		// No debounce wait: the resync primes the debounced value, so the very
		// next request already carries the external query.
		// Flush router commits and effects on macrotask ticks until the resync
		// render lands — still far below the debounce delay, so a request that
		// already carries the external query proves priming, not settling.
		for (let tick = 0; tick < 100 && view.getByTestId("input-q").textContent !== "external"; tick++) {
			await act(async () => {
				await sleep(0);
			});
		}
		const primedQ = requests.at(-1)?.q;

		await act(async () => {
			await sleep(400);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		// The only post-push URL is the external one itself: nothing reverted
		// it to the previous query in between — and the page never attempted
		// a navigate of its own.
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedQ).toBe("external");
	});

	test("clearFilters leaves a clean URL that nothing reverts", async () => {
		const router = createProbeRouter("/collections/?q=anna&sort=name-desc");
		const view = await renderSettled(router, "anna");
		const seen = trackSearches(router);
		const attempts = trackNavigateAttempts(router);
		const mark = seen.length;

		fireEvent.click(view.getByRole("button", { name: "clear filters" }));
		await waitFor(() => expect(view.getByTestId("input-q").textContent).toBe(""));

		await act(async () => {
			await sleep(400);
		});

		expect(router.state.location.searchStr).not.toContain("q=");
		expect(seen.slice(mark).some((entry) => entry.includes("q=anna"))).toBe(false);
		// The only navigate attempt is clearFilters' own; the hook never fired
		// a reverting one behind it.
		expect(attempts).toHaveLength(1);
	});

	test("ordinary typing navigates at once but debounces into the request", async () => {
		const router = createProbeRouter("/collections/");
		const attempts = trackNavigateAttempts(router);
		const view = await renderSettled(router, "");

		fireEvent.click(view.getByRole("button", { name: "type query" }));
		// The navigate fired with the keystroke (this also proves the attempt
		// tracker above observes hook navigates); the request still carries
		// the previous (empty) debounced URL value.
		expect(attempts).toHaveLength(1);
		expect(requests.at(-1)?.q).toBeUndefined();
		await waitFor(() => expect(router.state.location.searchStr).toContain("q=typed"));
		expect(requests.at(-1)?.q).toBeUndefined();

		await act(async () => {
			await sleep(400);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.q).toBe("typed");
		// No second navigate: the debounced value only feeds the request.
		expect(attempts).toHaveLength(1);
	});
});
