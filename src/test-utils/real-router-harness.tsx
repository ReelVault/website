import type { AnyRouter, ErrorRouteComponent } from "@tanstack/react-router";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet } from "@tanstack/react-router";

import { NavigationFocus } from "@/components/navigation-focus";

/**
 * The repo's first harness built on a real TanStack Router (memory history):
 * the mock-router suites cannot observe load-lane semantics — whether
 * `invalidate` re-runs `beforeLoad` after a match errored, or whether
 * `onRendered` fires before passive effects commit a pathname. Only fixtures
 * imported by `*.test.*` files may use this.
 */

export interface FlakyBeforeLoadRouter {
	router: AnyRouter;
	/** How many times the flaky route's `beforeLoad` ran. */
	beforeLoadCalls: () => number;
}

/**
 * One route whose `beforeLoad` throws `makeError()` on its first run and
 * passes after that, plus a home route. Starts on the flaky route so the
 * error screen under test is the initial render.
 */
export function createFlakyBeforeLoadRouter(options: {
	makeError: () => unknown;
	errorComponent: ErrorRouteComponent;
}): FlakyBeforeLoadRouter {
	let calls = 0;

	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const indexRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/",
		component: () => <div>home</div>,
	});
	const flakyRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/flaky",
		beforeLoad: () => {
			calls++;
			if (calls === 1) throw options.makeError();
		},
		component: () => <div>flaky ok</div>,
		errorComponent: options.errorComponent,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([indexRoute, flakyRoute]),
		history: createMemoryHistory({ initialEntries: ["/flaky"] }),
	});

	return { router, beforeLoadCalls: () => calls };
}

/**
 * Two pages that each own a `main#main-content` landmark (the production
 * pages' shape), a third page gated by a delayed loader, and the real
 * `NavigationFocus` in the root layout. `defaultPendingMs: 0` makes the
 * pending window deterministic instead of the production 250 ms grace;
 * pass `defaultPendingMs: 250` (the production value) plus a loader longer
 * than that to exercise the window where the outgoing page stays on screen.
 */
export interface MainPagesRouterOptions {
	defaultPendingMs?: number;
	slowLoaderMs?: number;
}
function mainPage(label: string) {
	return () => (
		<main id="main-content" tabIndex={-1}>
			{label}
		</main>
	);
}

export function createMainPagesRouter(options: MainPagesRouterOptions = {}) {
	const defaultPendingMs = options.defaultPendingMs ?? 0;
	const slowLoaderMs = options.slowLoaderMs ?? 80;
	const rootRoute = createRootRoute({
		component: () => (
			<>
				<NavigationFocus />
				<Outlet />
			</>
		),
	});
	const aRoute = createRoute({ getParentRoute: () => rootRoute, path: "/a", component: mainPage("page a") });
	const bRoute = createRoute({ getParentRoute: () => rootRoute, path: "/b", component: mainPage("page b") });
	const slowRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/slow",
		// Re-run the loader on every visit so a revisit also sits in the
		// pending window instead of replaying the cached first load.
		staleTime: 0,
		shouldReload: true,
		loader: async () => {
			await new Promise((resolve) => {
				setTimeout(resolve, slowLoaderMs);
			});
		},
		component: mainPage("page slow"),
		pendingComponent: () => <div>loading slow</div>,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([aRoute, bRoute, slowRoute]),
		history: createMemoryHistory({ initialEntries: ["/a"] }),
		defaultPendingMs,
	});

	return router;
}
