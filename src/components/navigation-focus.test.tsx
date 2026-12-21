import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * A forward SPA navigation moves focus to the new page's main landmark;
 * popstate and search-only changes leave focus where the user put it.
 */

ensureDom();

const location = { pathname: "/movies", href: "/movies" };
interface HistoryAction {
	type: string;
}
interface HistoryArgs {
	action: HistoryAction;
	location: { pathname: string };
}
let historyListener: ((args: HistoryArgs) => void) | null = null;
let renderedListener: ((event: { toLocation: { pathname: string } }) => void) | null = null;

// One stable router object, like the real router: subscription effects key on its identity.
const fakeRouter = {
	history: {
		subscribe: (callback: (args: HistoryArgs) => void) => {
			historyListener = callback;

			return () => {
				historyListener = null;
			};
		},
	},
	subscribe: (_eventType: string, callback: (event: { toLocation: { pathname: string } }) => void) => {
		renderedListener = callback;

		return () => {
			renderedListener = null;
		};
	},
};

await mockRouter({
	useLocation: (options?: { select?: (loc: typeof location) => unknown }) => (options?.select ? options.select(location) : location),
	useRouter: () => fakeRouter,
});

const { act, cleanup, render } = await import("@testing-library/react");
const { NavigationFocus } = await import("@/components/navigation-focus");

afterEach(() => {
	cleanup();
	location.pathname = "/movies";
	location.href = "/movies";
});

afterAll(() => {
	unregisterDom();
});

function harness() {
	return (
		<>
			<main id="main-content" tabIndex={-1}>
				content
			</main>
			<NavigationFocus />
		</>
	);
}

function harnessWith(label: string) {
	return (
		<>
			<main key={label} id="main-content" tabIndex={-1}>
				{label}
			</main>
			<NavigationFocus />
		</>
	);
}

/** Fires the history action first (as the browser does), commits the new location, then signals the router rendered it. */
function navigate(view: ReturnType<typeof render>, actionType: string, pathname: string, href: string): void {
	location.pathname = pathname;
	location.href = href;
	act(() => historyListener?.({ action: { type: actionType }, location: { pathname } }));
	view.rerender(harness());
	act(() => renderedListener?.({ toLocation: { pathname } }));
}

describe("NavigationFocus", () => {
	test("a push navigation focuses the main landmark; the initial mount does not", () => {
		const view = render(harness());
		const main = view.getByText("content");

		expect(document.activeElement).not.toBe(main);

		navigate(view, "PUSH", "/series", "/series");
		expect(document.activeElement).toBe(main);
	});

	test("a popstate navigation does not steal focus", () => {
		const view = render(harness());
		const main = view.getByText("content");

		navigate(view, "PUSH", "/series", "/series");
		expect(document.activeElement).toBe(main);
		main.blur();

		navigate(view, "BACK", "/movies", "/movies");
		expect(document.activeElement).not.toBe(main);
	});

	test("a slow chunk keeps focus off the outgoing main until the new page renders", () => {
		const view = render(harness());
		const outgoing = view.getByText("content");

		// The pathname commits while the lazy chunk is still pending: the router
		// has not rendered the new page, so the outgoing main must not take focus.
		location.pathname = "/series";
		location.href = "/series";
		act(() => historyListener?.({ action: { type: "PUSH" }, location: { pathname: "/series" } }));
		view.rerender(harness());
		expect(document.activeElement).not.toBe(outgoing);

		// The chunk arrives and the router renders the new page's main.
		view.rerender(harnessWith("next content"));
		const incoming = view.getByText("next content");
		expect(incoming).not.toBe(outgoing);
		expect(document.activeElement).not.toBe(incoming);

		act(() => renderedListener?.({ toLocation: { pathname: "/series" } }));
		expect(document.activeElement).toBe(incoming);
	});

	test("a popstate during a pending push cancels the pending focus", () => {
		const view = render(harness());
		const main = view.getByText("content");

		location.pathname = "/series";
		location.href = "/series";
		act(() => historyListener?.({ action: { type: "PUSH" }, location: { pathname: "/series" } }));
		view.rerender(harness());

		navigate(view, "BACK", "/movies", "/movies");
		expect(document.activeElement).not.toBe(main);
	});

	test("an onRendered fired before the passive effects still focuses the new main", () => {
		const view = render(harness());
		const outgoing = view.getByText("content");

		// The router emits onRendered from a layout effect, which can beat this
		// component's passive pathname effect: pendingFocus is not set yet when
		// the event fires, and the DOM still shows the outgoing page.
		location.pathname = "/series";
		location.href = "/series";
		act(() => historyListener?.({ action: { type: "PUSH" }, location: { pathname: "/series" } }));
		act(() => renderedListener?.({ toLocation: { pathname: "/series" } }));
		expect(document.activeElement).not.toBe(outgoing);

		// The commit lands and the passive effect runs: the landmark on screen
		// is no longer the one captured at history time, so focus moves now
		// instead of waiting for a second onRendered that never comes.
		view.rerender(harnessWith("next content"));
		const incoming = view.getByText("next content");

		expect(incoming).not.toBe(outgoing);
		expect(document.activeElement).toBe(incoming);
	});

	test("a stale last-rendered pathname from an earlier visit does not focus the outgoing main on a slow revisit", () => {
		// The real-router harness does not reproduce the stale-ref window (the
		// intermediate page's onRendered overwrites it there), so this fake
		// harness presets the audit's precondition directly: the recorded
		// last-rendered pathname still names the first /a visit when the
		// revisit push to /a starts while /b is on screen.
		location.pathname = "/a";
		location.href = "/a";
		const view = render(harnessWith("page a"));
		const firstMain = view.getByText("page a");
		act(() => renderedListener?.({ toLocation: { pathname: "/a" } }));

		location.pathname = "/b";
		location.href = "/b";
		act(() => historyListener?.({ action: { type: "PUSH" }, location: { pathname: "/b" } }));
		view.rerender(harnessWith("page b"));
		const outgoing = view.getByText("page b");
		expect(outgoing).not.toBe(firstMain);
		outgoing.blur();

		// Slow revisit: the pathname commits to /a while /b's main is still
		// the landmark on screen. Focus must not land on that outgoing main
		// just because /a was rendered earlier in the session.
		location.pathname = "/a";
		location.href = "/a";
		act(() => historyListener?.({ action: { type: "PUSH" }, location: { pathname: "/a" } }));
		view.rerender(harnessWith("page b"));
		expect(view.getByText("page b")).toBe(outgoing);
		expect(document.activeElement).not.toBe(outgoing);

		// The new page commits; its onRendered focuses the new main.
		view.rerender(harnessWith("page a again"));
		const incoming = view.getByText("page a again");
		act(() => renderedListener?.({ toLocation: { pathname: "/a" } }));
		expect(document.activeElement).toBe(incoming);
	});

	test("a search-only push does not move focus, nor leak into a later popstate", () => {
		const view = render(harness());
		const main = view.getByText("content");

		navigate(view, "PUSH", "/movies", "/movies?genre=drama");
		expect(document.activeElement).not.toBe(main);

		navigate(view, "BACK", "/series", "/series");
		expect(document.activeElement).not.toBe(main);
	});
});
