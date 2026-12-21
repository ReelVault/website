import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { RouterProvider } from "@tanstack/react-router";

import { createMainPagesRouter } from "@/test-utils/real-router-harness";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * With a real router: a hot navigation focuses the new page's main promptly
 * (well inside the fallback retry deadline), and a delayed-loader navigation
 * focuses it once the slow page renders — never the outgoing main. The
 * harness router's paths are not in the production `Register` union, so the
 * tests navigate through memory history — the PUSH `NavigationFocus` listens
 * to — instead of typed `router.navigate`.
 */

ensureDom();

const { act, cleanup, render, waitFor } = await import("@testing-library/react");

afterEach(() => cleanup());
afterAll(() => unregisterDom());

describe("NavigationFocus with a real router", () => {
	test("a hot navigation focuses the new page's main right away", async () => {
		const router = createMainPagesRouter();
		const view = render(<RouterProvider router={router} />);

		await waitFor(() => expect(view.getByText("page a")).toBeTruthy());
		(document.activeElement as HTMLElement | null)?.blur();

		act(() => {
			router.history.push("/b");
		});

		await waitFor(() => expect(view.getByText("page b")).toBeTruthy());
		expect(document.activeElement).toBe(view.getByText("page b"));
	});

	test("a revisit to a slow page under the production pending window never focuses the outgoing main", async () => {
		// Production grace (main.tsx: defaultPendingMs 250) plus a 400 ms loader:
		// the outgoing page stays on screen well past the pathname commit.
		// `/slow -> /b -> /slow` is the revisit shape: the target pathname was
		// already rendered earlier in this session.
		const router = createMainPagesRouter({ defaultPendingMs: 250, slowLoaderMs: 400 });
		const view = render(<RouterProvider router={router} />);

		await waitFor(() => expect(view.getByText("page a")).toBeTruthy());
		act(() => {
			router.history.push("/slow");
		});
		await waitFor(() => expect(view.getByText("page slow")).toBeTruthy());

		act(() => {
			router.history.push("/b");
		});
		await waitFor(() => expect(view.getByText("page b")).toBeTruthy());
		const outgoing = view.getByText("page b");
		(document.activeElement as HTMLElement | null)?.blur();

		act(() => {
			router.history.push("/slow");
		});

		// Inside the pending window the outgoing page is still the one on
		// screen; focus must not land on its (about to be replaced) main.
		// The push act above flushed the pathname commit (and with it the
		// passive focus effect) while the 400 ms loader is still running.
		expect(view.getByText("page b")).toBeTruthy();
		expect(document.activeElement).not.toBe(outgoing);

		await waitFor(() => expect(view.getByText("page slow")).toBeTruthy());
		expect(document.activeElement).toBe(view.getByText("page slow"));
		expect(document.activeElement).not.toBe(outgoing);
	});

	test("a delayed-loader navigation focuses the slow page's main after it renders", async () => {
		const router = createMainPagesRouter();
		const view = render(<RouterProvider router={router} />);

		await waitFor(() => expect(view.getByText("page a")).toBeTruthy());
		const outgoing = view.getByText("page a");
		(document.activeElement as HTMLElement | null)?.blur();

		act(() => {
			router.history.push("/slow");
		});

		await waitFor(() => expect(view.getByText("page slow")).toBeTruthy());
		expect(document.activeElement).toBe(view.getByText("page slow"));
		expect(document.activeElement).not.toBe(outgoing);
	});
});
