import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { NetworkError, ReelVaultError } from "@reelvault/sdk/client";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The route error boundary must keep the same three auth states as the live guard. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const navigate = mock((_options: { to: string }) => undefined);
const router = await import("@tanstack/react-router");

function MockLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
	return (
		<a href={to} className={className}>
			{children}
		</a>
	);
}

await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => navigate,
	Link: MockLink,
}));

const { RouteErrorScreen } = await import("@/components/router/route-error-screen");

afterEach(() => {
	cleanup();
	navigate.mockClear();
});

afterAll(() => {
	unregisterDom();
});

describe("RouteErrorScreen auth states", () => {
	test("a 403 shows no-access with a back action, never a login form", () => {
		const view = render(<RouteErrorScreen error={new ReelVaultError(403, "Forbidden", null, "/v1/bootstrap")} reset={() => undefined} />);

		expect(view.getByText(m.auth_no_access_title())).toBeTruthy();
		view.container.querySelector("button")?.click();
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard" });
		expect(view.container.querySelector('input[type="password"]')).toBeNull();
	});

	test("a transport failure shows a retry screen", () => {
		const reset = mock(() => undefined);
		const view = render(<RouteErrorScreen error={new NetworkError("offline", "/v1/bootstrap")} reset={reset} />);

		expect(view.getByText(m.auth_server_unreachable_title())).toBeTruthy();
		view.getByRole("button", { name: m.common_try_again() }).click();
		expect(reset).toHaveBeenCalledTimes(1);
	});

	test("an unrelated render error keeps the generic screen", () => {
		const view = render(<RouteErrorScreen error={new Error("render failed")} reset={() => undefined} />);

		expect(view.getByText(m.components_route_error_heading())).toBeTruthy();
		expect(view.queryByText(m.auth_server_unreachable_title())).toBeNull();
	});
});
