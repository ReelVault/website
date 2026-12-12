import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import { LoadingScreen } from "./components/loading-screen";
import { NotFoundScreen } from "./components/router/not-found-screen";
import { RouteErrorScreen } from "./components/router/route-error-screen";
import { detach } from "./lib/detach";
import { installLocalErrorReporting } from "./lib/local-error-reporting";
import { queryClient } from "./lib/query-client";
import { routeTree } from "./routeTree.gen";
import { parseSearchParams, stringifySearchParams } from "./types/search-params";
import { silenceSkippedViewTransitions } from "./utils/view-transition-rejections";

silenceSkippedViewTransitions();
installLocalErrorReporting();

// Create a new router instance with production-grade defaults
const router = createRouter({
	routeTree,
	context: {
		queryClient,
	},
	defaultPreload: "intent",
	defaultPreloadStaleTime: 0,
	scrollRestoration: true,
	// Page-to-page cross-fades and poster morphs made /movies → /details feel slow;
	// in-place tab/filter feedback uses React's <ViewTransition> instead.
	defaultViewTransition: false,
	defaultNotFoundComponent: NotFoundScreen,
	defaultErrorComponent: RouteErrorScreen,
	defaultPendingComponent: LoadingScreen,
	defaultPendingMs: 250,
	defaultPendingMinMs: 500,
	parseSearch: parseSearchParams,
	stringifySearch: stringifySearchParams,
});

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}

/**
 * Start fetching the matched routes' lazy chunks immediately, before the
 * router's load lane resolves `beforeLoad` (bootstrap + auth guard). The
 * router only starts component chunk loads after those guards settle, which
 * serializes a full bootstrap RTT in front of every cold deep link. Calling
 * a lazy component's `preload()` early is deduped by the retryable loader
 * behind it, so the router's own load reuses the same in-flight fetch.
 * Failures are detached: the router's own load attempt surfaces them (and
 * the stale-chunk reload guard) exactly as before.
 */
function preloadInitialRouteChunks(): void {
	try {
		for (const match of router.matchRoutes(window.location.pathname)) {
			const component = router.routesById[match.routeId].options.component;
			const pending = component?.preload?.();
			if (pending) detach(pending);
		}
	} catch {
		// Matching the current location cannot fail in practice; chunk
		// preloading is an optimization, never a navigation prerequisite.
	}
}

preloadInitialRouteChunks();

const rootElement = document.getElementById("root");
if (rootElement && !rootElement.innerHTML) {
	const root = ReactDOM.createRoot(rootElement, {
		onUncaughtError: (error, errorInfo) => {
			console.error("[ReelVault] Uncaught React error", error, errorInfo.componentStack);
		},
		onCaughtError: (error, errorInfo) => {
			console.error("[ReelVault] Caught React error", error, errorInfo.componentStack);
		},
		onRecoverableError: (error, errorInfo) => {
			console.error("[ReelVault] Recoverable React error", error, errorInfo.componentStack);
		},
	});
	root.render(
		<StrictMode>
			<QueryClientProvider client={queryClient}>
				<RouterProvider router={router} />
			</QueryClientProvider>
		</StrictMode>,
	);
}
