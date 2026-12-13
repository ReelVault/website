import { useLocation, useRouter } from "@tanstack/react-router";
import type { RefObject } from "react";
import { useEffect, useRef } from "react";

/** How long the fallback retry loop keeps looking for the new page's landmark. */
const FOCUS_RETRY_MS = 5_000;

interface PendingFocus {
	pathname: string;
	outgoingMain: HTMLElement | null;
}
type PendingFocusRef = RefObject<PendingFocus | null>;
type FocusFrameRef = RefObject<number | null>;

function cancelFocusRetry(frameRef: FocusFrameRef): void {
	if (frameRef.current !== null) {
		cancelAnimationFrame(frameRef.current);
		frameRef.current = null;
	}
}

/** Focuses the current landmark if one exists; reports whether it did. */
function focusCurrentMain(pendingRef: PendingFocusRef, frameRef: FocusFrameRef): boolean {
	const main = document.getElementById("main-content");
	if (!main) return false;

	pendingRef.current = null;
	cancelFocusRetry(frameRef);
	main.focus({ preventScroll: true });

	return true;
}

/**
 * Fallback for navigations where `onRendered` never arrives (or arrives
 * before the landmark mounts): poll per frame for a landmark that is not
 * the outgoing page's, bounded by FOCUS_RETRY_MS. On expiry, whatever
 * landmark is on screen is the page the user ended up on, so focus it.
 */
function scheduleFocusRetry(pendingRef: PendingFocusRef, frameRef: FocusFrameRef): void {
	cancelFocusRetry(frameRef);
	const deadline = performance.now() + FOCUS_RETRY_MS;
	const tick = () => {
		frameRef.current = null;
		const pending = pendingRef.current;
		if (!pending) return;

		const main = document.getElementById("main-content");
		if (main && main !== pending.outgoingMain) {
			focusCurrentMain(pendingRef, frameRef);

			return;
		}

		if (performance.now() >= deadline) {
			if (!focusCurrentMain(pendingRef, frameRef)) pendingRef.current = null;

			return;
		}

		frameRef.current = requestAnimationFrame(tick);
	};

	frameRef.current = requestAnimationFrame(tick);
}

/**
 * Moves keyboard focus to the new page's `main` landmark after a forward
 * navigation, so keyboard and screen-reader users land at the top of the new
 * page instead of losing focus to `<body>` when the clicked link unmounts.
 * Back/forward (popstate) navigations are left alone — scroll restoration
 * owns those, and stealing focus there would fight it. Search-only changes
 * (same pathname) never move focus. Pages without the shared anchor simply
 * have no target.
 *
 * A slow lazy chunk replaces the outgoing page only after the pending window,
 * so at the pathname commit the landmark in the DOM may still belong to the
 * outgoing page (or not exist yet). The focus therefore waits for the router's
 * `onRendered` (the new matches are committed) and, as a fallback, for a
 * landmark node that is not the outgoing one — never for the outgoing node
 * itself while the navigation is still pending.
 */
export function NavigationFocus() {
	const router = useRouter();
	const pathname = useLocation({ select: (location) => location.pathname });
	// The pathname a forward navigation is heading to, recorded by the history
	// subscriber below; the decision happens in the effect, after the new page
	// has committed. Matching the recorded pathname (instead of a boolean)
	// keeps a search-only push from leaking into a later popstate to a
	// different page.
	const forwardPathnameRef = useRef<string | null>(null);
	// The landmark on screen when the forward navigation started, captured
	// synchronously by the history subscriber below — before any commit can
	// replace it, so it always names the outgoing page's main.
	const forwardOutgoingMainRef = useRef<HTMLElement | null>(null);
	// The pathname the router most recently finished rendering, recorded on
	// every `onRendered` (pending or not): `onRendered` can fire from a layout
	// effect before this component's passive pathname effect runs.
	const lastRenderedPathnameRef = useRef<string | null>(null);
	const previousPathnameRef = useRef<string | null>(null);
	// A forward navigation whose landmark has not been focused yet. The
	// outgoing landmark is remembered so the retry loop can tell the new
	// page's main apart from the one still on screen during a slow chunk.
	const pendingFocusRef = useRef<PendingFocus | null>(null);
	const focusFrameRef = useRef<number | null>(null);

	useEffect(() => {
		const unsubscribeHistory = router.history.subscribe(({ action, location }) => {
			if (action.type === "PUSH" || action.type === "REPLACE") {
				forwardPathnameRef.current = location.pathname;
				forwardOutgoingMainRef.current = document.getElementById("main-content");
				// A render recorded for an earlier visit must not satisfy the
				// immediate-focus check for this navigation; the new page's
				// own onRendered records it again after the push.
				lastRenderedPathnameRef.current = null;
			} else {
				// Popstate owns focus/scroll restoration: drop any pending focus.
				forwardPathnameRef.current = null;
				forwardOutgoingMainRef.current = null;
				pendingFocusRef.current = null;
				cancelFocusRetry(focusFrameRef);
			}
		});
		// Fires after the new matches commit, so the landmark found here is the
		// new page's (or the persistent layout main that wraps it).
		const unsubscribeRendered = router.subscribe("onRendered", (event) => {
			lastRenderedPathnameRef.current = event.toLocation.pathname;
			const pending = pendingFocusRef.current;
			if (!pending || pending.pathname !== event.toLocation.pathname) return;

			if (!focusCurrentMain(pendingFocusRef, focusFrameRef)) scheduleFocusRetry(pendingFocusRef, focusFrameRef);
		});

		return () => {
			unsubscribeHistory();
			unsubscribeRendered();
			cancelFocusRetry(focusFrameRef);
			pendingFocusRef.current = null;
		};
	}, [router]);

	useEffect(() => {
		const previousPathname = previousPathnameRef.current;
		previousPathnameRef.current = pathname;
		const shouldFocus = forwardPathnameRef.current === pathname && previousPathname !== null && previousPathname !== pathname;
		forwardPathnameRef.current = null;
		const outgoingMain = forwardOutgoingMainRef.current;
		forwardOutgoingMainRef.current = null;
		if (!shouldFocus) return;

		pendingFocusRef.current = { pathname, outgoingMain };
		// Hot navigation: the new page (or its render event) already committed,
		// so the landmark on screen is not the outgoing one — focus it now
		// instead of waiting for an `onRendered` that may already have fired.
		// A still-pending chunk or a persistent layout main (same node) falls
		// through to the `onRendered`/retry wait below.
		const currentMain = document.getElementById("main-content");
		if (currentMain && (currentMain !== outgoingMain || lastRenderedPathnameRef.current === pathname)) {
			focusCurrentMain(pendingFocusRef, focusFrameRef);

			return;
		}

		scheduleFocusRetry(pendingFocusRef, focusFrameRef);
	}, [pathname]);

	return null;
}
