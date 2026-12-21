import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import ReactDOM from "react-dom/client";

import { LoadingScreen } from "./components/loading-screen";
import { NotFoundScreen } from "./components/router/not-found-screen";
import { RootErrorBoundary } from "./components/router/root-error-boundary";
import { RouteErrorScreen } from "./components/router/route-error-screen";
import { registerOverlayHistory } from "./hooks/use-overlay-history";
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
	// Owner decision (V-117 31-F-13): keep the full-screen pending screen off
	// fast navigations (250 ms) and avoid a blink when it does show (500 ms min);
	// lazy route layouts render RouteLayoutSkeleton through Suspense meanwhile.
	defaultPendingMs: 250,
	defaultPendingMinMs: 500,
	parseSearch: parseSearchParams,
	stringifySearch: stringifySearchParams,
});
registerOverlayHistory(router.history);

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}

/**
 * Start fetching the matched routes' lazy chunks immediately, before the
 * router's load lane resolves `beforeLoad` (viewer + auth guard). The
 * router only starts component chunk loads after those guards settle, which
 * serializes a full viewer RTT in front of every cold deep link. Calling
 * a lazy component's `preload()` early is deduped by the retryable loader
 * behind it, so the router's own load reuses the same in-flight fetch.
 * Failures are detached: the router's own load attempt surfaces them (and
 * the stale-chunk reload guard) exactly as before.
 */
function preloadMatchedRouteChunks(pathname: string): void {
	try {
		for (const match of router.matchRoutes(pathname)) {
			const pending = router.loadRouteChunk(router.routesById[match.routeId]);
			if (pending) detach(pending);
		}
	} catch {
		// Matching the navigation target cannot fail in practice; chunk
		// preloading is an optimization, never a navigation prerequisite.
	}
}

preloadMatchedRouteChunks(window.location.pathname);

// In-app navigations hit the same serialization: the load lane awaits the
// serial `beforeLoad` chain (root setup/announcement, then the layout auth
// guard) before any chunk fetch starts. `onBeforeLoad` fires synchronously
// at navigation start, before that chain, so destination chunks fetch in
// parallel with the guards instead of after them — the guards still gate
// commit/render. Search/hash-only navigations keep the already-loaded page
// chunk, so they are skipped. Redirects re-fire the event for the target;
// the first hop's chunk preload is deduped/cached like any intent preload.
router.subscribe("onBeforeLoad", (event) => {
	if (!event.pathChanged) return;
	preloadMatchedRouteChunks(event.toLocation.pathname);
});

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
			<RootErrorBoundary>
				<QueryClientProvider client={queryClient}>
					<RouterProvider router={router} />
				</QueryClientProvider>
			</RootErrorBoundary>
		</StrictMode>,
	);
}
