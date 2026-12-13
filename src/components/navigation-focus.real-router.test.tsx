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
