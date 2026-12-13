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

await mockRouter({
	useLocation: (options?: { select?: (loc: typeof location) => unknown }) => (options?.select ? options.select(location) : location),
	useRouter: () => ({
		history: {
			subscribe: (callback: (args: HistoryArgs) => void) => {
				historyListener = callback;

				return () => {
					historyListener = null;
				};
			},
		},
	}),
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

/** Fires the history action first (as the browser does), then commits the new location. */
function navigate(view: ReturnType<typeof render>, actionType: string, pathname: string, href: string): void {
	location.pathname = pathname;
	location.href = href;
	act(() => historyListener?.({ action: { type: actionType }, location: { pathname } }));
	view.rerender(harness());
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

	test("a search-only push does not move focus, nor leak into a later popstate", () => {
		const view = render(harness());
		const main = view.getByText("content");

		navigate(view, "PUSH", "/movies", "/movies?genre=drama");
		expect(document.activeElement).not.toBe(main);

		navigate(view, "BACK", "/series", "/series");
		expect(document.activeElement).not.toBe(main);
	});
});
