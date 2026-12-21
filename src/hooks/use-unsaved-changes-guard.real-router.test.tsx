import { afterEach, describe, expect, test } from "bun:test";

import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";

import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * With a real router (memory history): the guard's `router.history.block`
 * intercepts BOTH a pathname navigation and a search-only one (`?tab=` on
 * the same pathname) — the settings tab switch cannot discard unsaved edits
 * silently. Staying cancels the navigation; leaving lets it through. A
 * clean form navigates without asking.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

function GuardedPage({ hasChanges }: { hasChanges: boolean }) {
	const { leaveRequested, answerLeave } = useUnsavedChangesGuard(hasChanges);

	return (
		<div>
			<p>guarded page</p>
			<p>{leaveRequested ? "leave-requested" : "leave-idle"}</p>
			<button type="button" onClick={() => answerLeave(false)}>
				probe-stay
			</button>
			<button type="button" onClick={() => answerLeave(true)}>
				probe-leave
			</button>
		</div>
	);
}

function createProbeRouter(hasChanges: boolean, initialEntry: string) {
	const rootRoute = createRootRoute({ component: () => <Outlet /> });
	const settingsRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/settings",
		component: () => <GuardedPage hasChanges={hasChanges} />,
	});
	const otherRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: "/other",
		component: () => <div>other page</div>,
	});
	const router = createRouter({
		routeTree: rootRoute.addChildren([settingsRoute, otherRoute]),
		history: createMemoryHistory({ initialEntries: [initialEntry] }),
	});

	return router;
}

const sleep = (ms: number) =>
	new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});

async function renderGuarded(hasChanges: boolean) {
	const router = createProbeRouter(hasChanges, "/settings?tab=notifications");
	const view = render(<RouterProvider router={router} />);
	await view.findByText("guarded page");

	return { router, view };
}

describe("useUnsavedChangesGuard with a real router", () => {
	test("a dirty guard intercepts a search-only ?tab= navigation; stay keeps the URL, leave lets it through", async () => {
		const { router, view } = await renderGuarded(true);

		// Navigation via memory history, not `router.navigate(...)`: the
		// navigate promise stays pending while the blocker waits for the
		// answer (that pending promise is the block working, not a hang).
		act(() => {
			router.history.push("/settings?tab=announcement");
		});
		await act(async () => {
			await sleep(50);
		});

		expect(view.getByText("leave-requested")).toBeTruthy();
		expect(router.state.location.searchStr).toContain("tab=notifications");

		fireEvent.click(view.getByRole("button", { name: "probe-stay" }));
		await act(async () => {
			await sleep(50);
		});
		expect(view.getByText("leave-idle")).toBeTruthy();
		expect(router.state.location.searchStr).toContain("tab=notifications");

		act(() => {
			router.history.push("/settings?tab=announcement");
		});
		await act(async () => {
			await sleep(50);
		});
		expect(view.getByText("leave-requested")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "probe-leave" }));
		await waitFor(() => expect(router.state.location.searchStr).toContain("tab=announcement"));
	});

	test("a dirty guard intercepts a pathname navigation until the user leaves", async () => {
		const { router, view } = await renderGuarded(true);

		act(() => {
			router.history.push("/other");
		});
		await act(async () => {
			await sleep(50);
		});

		expect(view.getByText("leave-requested")).toBeTruthy();
		expect(router.state.location.pathname).toBe("/settings");

		fireEvent.click(view.getByRole("button", { name: "probe-leave" }));
		await waitFor(() => expect(router.state.location.pathname).toBe("/other"));
		expect(view.getByText("other page")).toBeTruthy();
	});

	test("a clean guard lets a search-only navigation through without asking", async () => {
		const { router, view } = await renderGuarded(false);

		act(() => {
			router.history.push("/settings?tab=announcement");
		});

		await waitFor(() => expect(router.state.location.searchStr).toContain("tab=announcement"));
		expect(view.getByText("leave-idle")).toBeTruthy();
	});
});
