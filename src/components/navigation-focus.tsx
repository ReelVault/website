import { useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

/**
 * Moves keyboard focus to the new page's `main` landmark after a forward
 * navigation, so keyboard and screen-reader users land at the top of the new
 * page instead of losing focus to `<body>` when the clicked link unmounts.
 * Back/forward (popstate) navigations are left alone — scroll restoration
 * owns those, and stealing focus there would fight it. Search-only changes
 * (same pathname) never move focus. Pages without the shared anchor simply
 * have no target.
 */
export function NavigationFocus() {
	const router = useRouter();
	const pathname = useLocation({ select: (location) => location.pathname });
	// The pathname a forward navigation is heading to, recorded by the history
	// subscriber below; the focus happens in the effect, after the new page
	// has committed and its landmark exists. Matching the recorded pathname
	// (instead of a boolean) keeps a search-only push from leaking into a
	// later popstate to a different page.
	const forwardPathnameRef = useRef<string | null>(null);
	const previousPathnameRef = useRef<string | null>(null);

	useEffect(
		() =>
			router.history.subscribe(({ action, location }) => {
				if (action.type === "PUSH" || action.type === "REPLACE") forwardPathnameRef.current = location.pathname;
			}),
		[router],
	);

	useEffect(() => {
		const previousPathname = previousPathnameRef.current;
		previousPathnameRef.current = pathname;
		const shouldFocus = forwardPathnameRef.current === pathname && previousPathname !== null && previousPathname !== pathname;
		forwardPathnameRef.current = null;
		if (shouldFocus) document.getElementById("main-content")?.focus({ preventScroll: true });
	}, [pathname]);

	return null;
}
