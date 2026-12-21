import { afterAll, afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { RootErrorBoundary } = await import("@/components/router/root-error-boundary");

const consoleError = spyOn(console, "error").mockImplementation(() => undefined);

function Thrower(): never {
	throw new Error("root render failed");
}

afterEach(() => {
	cleanup();
	consoleError.mockClear();
});

afterAll(() => {
	consoleError.mockRestore();
	unregisterDom();
});

describe("RootErrorBoundary", () => {
	test("renders children while healthy", () => {
		const view = render(
			<RootErrorBoundary>
				<p>Healthy shell</p>
			</RootErrorBoundary>,
		);

		expect(view.getByText("Healthy shell")).toBeTruthy();
		expect(consoleError).not.toHaveBeenCalled();
	});

	test("a render failure above the layout shows the fallback and retries", () => {
		const onReload = mock(() => undefined);
		const view = render(
			<RootErrorBoundary onReload={onReload}>
				<Thrower />
			</RootErrorBoundary>,
		);

		expect(view.getByText(m.components_route_error_heading())).toBeTruthy();
		expect(view.getByText(m.components_route_error_description())).toBeTruthy();
		expect(view.getByRole("link", { name: m.components_go_home() }).getAttribute("href")).toBe("/");
		expect(consoleError).toHaveBeenCalledWith("[ReelVault] Root render failed", expect.any(Error), expect.any(String));

		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));
		expect(onReload).toHaveBeenCalledTimes(1);
	});
});
