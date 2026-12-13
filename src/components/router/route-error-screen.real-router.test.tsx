import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { NetworkError } from "@reelvault/sdk/client";
import { RouterProvider } from "@tanstack/react-router";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { createFlakyBeforeLoadRouter } from "@/test-utils/real-router-harness";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * With a real router: a `beforeLoad` that fails once must be re-run by the
 * error screen's Try again (invalidate + reset), in both the generic and the
 * network branch. `reset()` alone leaves the boundary error in place.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, render, waitFor } = await import("@testing-library/react");
const { RouteErrorScreen } = await import("@/components/router/route-error-screen");

afterEach(() => cleanup());
afterAll(() => unregisterDom());

describe("RouteErrorScreen retry with a real router", () => {
	test("the generic branch re-runs the failed beforeLoad and renders the page", async () => {
		const { router, beforeLoadCalls } = createFlakyBeforeLoadRouter({
			makeError: () => new Error("boom first"),
			errorComponent: RouteErrorScreen,
		});
		const view = render(<RouterProvider router={router} />);

		await waitFor(() => expect(view.getByText(m.components_route_error_heading())).toBeTruthy());
		expect(beforeLoadCalls()).toBe(1);

		act(() => {
			view.getByRole("button", { name: m.common_try_again() }).click();
		});

		await waitFor(() => expect(view.getByText("flaky ok")).toBeTruthy());
		expect(beforeLoadCalls()).toBe(2);
	});

	test("the network branch re-runs the failed beforeLoad and renders the page", async () => {
		const { router, beforeLoadCalls } = createFlakyBeforeLoadRouter({
			makeError: () => new NetworkError("offline", "/v1/bootstrap"),
			errorComponent: RouteErrorScreen,
		});
		const view = render(<RouterProvider router={router} />);

		await waitFor(() => expect(view.getByText(m.auth_server_unreachable_title())).toBeTruthy());
		expect(beforeLoadCalls()).toBe(1);

		act(() => {
			view.getByRole("button", { name: m.common_try_again() }).click();
		});

		await waitFor(() => expect(view.getByText("flaky ok")).toBeTruthy());
		expect(beforeLoadCalls()).toBe(2);
	});
});
