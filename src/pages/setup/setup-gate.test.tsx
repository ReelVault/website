import { afterEach, describe, expect, mock, test } from "bun:test";

import type React from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A known setup status from the cache keeps the wizard on screen when a
 * background refetch fails; the full error screen is only for a status read
 * that never produced data.
 */

ensureDom();
overwriteGetLocale(() => "en");

const router = await import("@tanstack/react-router");
function TestLink({ to, children }: { to: string; children?: React.ReactNode }) {
	return <a href={to}>{children}</a>;
}
await mock.module("@tanstack/react-router", () => ({ ...router, Link: TestLink }));

const { cleanup, render } = await import("@testing-library/react");
const { SetupGate } = await import("@/pages/setup/setup-gate");

afterEach(() => {
	cleanup();
});
registerDomSuite(() => mock.restore());

describe("setup gate", () => {
	test("a failed status read with no cached status shows the error screen with a retry", () => {
		const view = render(
			<SetupGate statusLoading={false} statusError statusHasData={false} isRequired setupSuccess={false} onRetry={() => undefined}>
				<div>wizard step</div>
			</SetupGate>,
		);

		expect(view.getByText("Could not check the server configuration")).toBeTruthy();
		expect(view.queryByText("wizard step")).toBeNull();
	});

	test("an already completed setup uses the shared empty state with a login action", () => {
		window.sessionStorage.clear();
		const view = render(
			<SetupGate statusLoading={false} statusError={false} statusHasData isRequired={false} setupSuccess={false} onRetry={() => undefined}>
				<div>wizard step</div>
			</SetupGate>,
		);

		expect(view.container.querySelector('[data-slot="empty"]')).not.toBeNull();
		expect(view.getByText("Setup is already complete")).toBeTruthy();
		expect(view.getByRole("link", { name: "Go to login" }).getAttribute("href")).toBe("/auth/login");
		expect(view.queryByText("wizard step")).toBeNull();
	});

	test("a failed status refetch with a cached status keeps the wizard", () => {
		const view = render(
			<SetupGate statusLoading={false} statusError statusHasData isRequired setupSuccess={false} onRetry={() => undefined}>
				<div>wizard step</div>
			</SetupGate>,
		);

		expect(view.getByText("wizard step")).toBeTruthy();
		expect(view.queryByText("Could not check the server configuration")).toBeNull();
	});
});
