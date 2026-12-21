import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The empty dashboard still exposes a top-level heading when there is no hero slide. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

function RouterLinkStub({ to, children }: { to?: string; children?: ReactNode }) {
	return <a href={to}>{children}</a>;
}

await mock.module("@tanstack/react-router", () => ({
	Link: RouterLinkStub,
}));

await mock.module("@/client/hooks/use-viewer", () => ({
	useIsAdmin: () => false,
}));

const { DashboardHeroEmpty } = await import("@/pages/web/dashboard/sections/dashboard-hero-empty");

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("dashboard hero empty state", () => {
	test("renders its title as the page's h1", () => {
		const view = render(<DashboardHeroEmpty onRetry={() => Promise.resolve()} />);

		expect(view.getByRole("heading", { level: 1, name: "Nothing to show yet" })).toBeTruthy();
	});
});
