import { afterEach, describe, expect, mock, test } from "bun:test";

import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";

import { ensureDom, registerDomSuite, unregisterDom } from "@/test-utils/register-dom";
import { searchPageSearchValidator } from "@/types/search-params";

/**
 * With a real router: the URL owns `?q=`. An external change (back/forward, a
 * pasted link) adopts the input and primes the search request at once, and
 * typing navigates at once while only the debounced URL value feeds the
 * request. The data hook is mocked; its captured request is the observable
 * "results" side, navigate attempts and resolved URLs are the URL side.
 */

ensureDom();

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const requests: Array<{ q: string }> = [];

await mock.module("@/client/hooks/use-universal-search", () => ({
	useUniversalSearch: (request: { q: string }) => {
		requests.push({ q: request.q });

		return {
			results: [],
			total: 0,
			page: 1,
			totalPages: 0,
			hasMore: false,
			isLoading: false,
			isFetching: false,
			isError: false,
			hasResults: false,
			refetch: () => Promise.resolve(),
		};
	},
}));

const { useSearchPage } = await import("@/pages/web/search/use-search-page");

afterEach(() => {
	cleanup();
	requests.length = 0;
});
registerDomSuite(() => {
	mock.restore();
	unregisterDom();
});

function Probe() {
	const { actions, query } = useSearchPage();

	return (
		<div>
			<span data-testid="input-q">{query}</span>
			<button type="button" onClick={() => actions.setQuery("typed")}>
				type query
			</button>
		</div>
	);
}

function createProbeRouter(initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const webLayoutRoute = createRoute({ id: "_web", getParentRoute: () => rootRoute, component: () => <Outlet /> });
	const searchRoute = createRoute({
		getParentRoute: () => webLayoutRoute,
		path: "/search",
		validateSearch: searchPageSearchValidator,
		component: Probe,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([webLayoutRoute.addChildren([searchRoute])]),
		history: createMemoryHistory({ initialEntries: [initialEntry] }),
	});

	return router;
}

const sleep = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});
/** Past the hook's 500 ms debounce, plus margin. */
const DEBOUNCE_SETTLE_MS = 650;

/** Records every resolved URL search string, in order. */
function trackSearches(router: ReturnType<typeof createProbeRouter>) {
	const seen: string[] = [];
	router.subscribe("onResolved", () => seen.push(router.state.location.searchStr));

	return seen;
}

/** Counts navigate *attempts*, including ones a later navigation coalesces away. */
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
	await act(async () => {
		await sleep(DEBOUNCE_SETTLE_MS);
	});

	return view;
}

describe("useSearchPage URL resync (real router)", () => {
	test("an external ?q= change primes the request at once and is never written back over", async () => {
		const router = createProbeRouter("/search?q=anna");
		const view = await renderSettled(router, "anna");
		const seen = trackSearches(router);
		const attempts = trackNavigateAttempts(router);
		const mark = seen.length;

		act(() => {
			router.history.push("/search?q=external");
		});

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
			await sleep(DEBOUNCE_SETTLE_MS);
		});

		expect(router.state.location.searchStr).toContain("q=external");
		expect(seen.slice(mark)).toEqual(["?q=external"]);
		expect(attempts).toEqual([]);
		expect(primedQ).toBe("external");
	});

	test("ordinary typing navigates at once but debounces into the request", async () => {
		const router = createProbeRouter("/search");
		const attempts = trackNavigateAttempts(router);
		const view = await renderSettled(router, "");

		fireEvent.click(view.getByRole("button", { name: "type query" }));
		// The navigate fired with the keystroke; the request still carries the
		// previous (empty) debounced URL value.
		expect(attempts).toHaveLength(1);
		expect(requests.at(-1)?.q).toBe("");
		await waitFor(() => expect(router.state.location.searchStr).toContain("q=typed"));
		expect(requests.at(-1)?.q).toBe("");

		await act(async () => {
			await sleep(DEBOUNCE_SETTLE_MS);
		});

		expect(router.state.location.searchStr).toContain("q=typed");
		expect(requests.at(-1)?.q).toBe("typed");
		// No second navigate: the debounced value only feeds the request.
		expect(attempts).toHaveLength(1);
	});
});
