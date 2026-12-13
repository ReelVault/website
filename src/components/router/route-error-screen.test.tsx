import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { NetworkError, ReelVaultError } from "@reelvault/sdk/client";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** The route error boundary must keep the same three auth states as the live guard. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const navigate = mock((_options: { to: string }) => undefined);
const invalidate = mock(() => Promise.resolve());
await mockRouter({ useNavigate: () => navigate, useRouter: () => ({ invalidate }) });

const { RouteErrorScreen } = await import("@/components/router/route-error-screen");

afterEach(() => {
	cleanup();
	navigate.mockClear();
	invalidate.mockClear();
});

afterAll(() => {
	unregisterDom();
});

/** The standalone variant is the page's only landmark and carries the shared anchor. */
function expectAnchoredStandaloneMain(container: HTMLElement): void {
	const mains = container.querySelectorAll("main");
	expect(mains).toHaveLength(1);
	expect(mains[0]?.id).toBe("main-content");
	expect(mains[0]?.getAttribute("tabindex")).toBe("-1");
}

describe("RouteErrorScreen auth states", () => {
	test("a 403 shows no-access with a back action, never a login form", () => {
		const view = render(<RouteErrorScreen error={new ReelVaultError(403, "Forbidden", null, "/v1/bootstrap")} reset={() => undefined} />);

		expect(view.getByText(m.auth_no_access_title())).toBeTruthy();
		expectAnchoredStandaloneMain(view.container);
		view.container.querySelector("button")?.click();
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard" });
		expect(view.container.querySelector('input[type="password"]')).toBeNull();
	});

	test("a transport failure shows a retry screen", () => {
		const reset = mock(() => undefined);
		const view = render(<RouteErrorScreen error={new NetworkError("offline", "/v1/bootstrap")} reset={reset} />);

		expect(view.getByText(m.auth_server_unreachable_title())).toBeTruthy();
		expectAnchoredStandaloneMain(view.container);
		view.getByRole("button", { name: m.common_try_again() }).click();
		expect(reset).toHaveBeenCalledTimes(1);
		// Retry must also invalidate so a failed `beforeLoad`/loader re-runs.
		expect(invalidate).toHaveBeenCalledTimes(1);
	});

	test("an unrelated render error keeps the generic screen", () => {
		const reset = mock(() => undefined);
		const view = render(<RouteErrorScreen error={new Error("render failed")} reset={reset} />);

		expect(view.getByText(m.components_route_error_heading())).toBeTruthy();
		expect(view.queryByText(m.auth_server_unreachable_title())).toBeNull();
		// Standalone (root/web error): the screen carries the page's only main.
		expectAnchoredStandaloneMain(view.container);

		view.getByRole("button", { name: m.common_try_again() }).click();
		expect(reset).toHaveBeenCalledTimes(1);
		expect(invalidate).toHaveBeenCalledTimes(1);
	});
});

describe("RouteErrorScreen inside a layout landmark", () => {
	test("renders a nested block, never a second main inside the layout main", async () => {
		const { MainLandmarkScope } = await import("@/components/router/main-landmark-scope");
		const view = render(
			<main id="main-content" tabIndex={-1}>
				<MainLandmarkScope>
					<RouteErrorScreen error={new Error("render failed")} reset={() => undefined} />
				</MainLandmarkScope>
			</main>,
		);

		expect(view.container.querySelectorAll("main")).toHaveLength(1);
		expect(view.getByText(m.components_route_error_heading())).toBeTruthy();
	});

	test("the auth branches nest the same way", async () => {
		const { MainLandmarkScope } = await import("@/components/router/main-landmark-scope");
		const view = render(
			<main id="main-content" tabIndex={-1}>
				<MainLandmarkScope>
					<RouteErrorScreen error={new NetworkError("offline", "/v1/bootstrap")} reset={() => undefined} />
				</MainLandmarkScope>
			</main>,
		);

		expect(view.container.querySelectorAll("main")).toHaveLength(1);
		expect(view.getByText(m.auth_server_unreachable_title())).toBeTruthy();
	});

	test("the denied branch nests the same way", async () => {
		const { MainLandmarkScope } = await import("@/components/router/main-landmark-scope");
		const view = render(
			<main id="main-content" tabIndex={-1}>
				<MainLandmarkScope>
					<RouteErrorScreen error={new ReelVaultError(403, "Forbidden", null, "/v1/bootstrap")} reset={() => undefined} />
				</MainLandmarkScope>
			</main>,
		);

		expect(view.container.querySelectorAll("main")).toHaveLength(1);
		expect(view.getByText(m.auth_no_access_title())).toBeTruthy();
	});
});
