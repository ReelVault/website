import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The API status badge in the admin header: a failed setup refetch with cached
 * data keeps the cached verdict; only a cold failure reports unavailable.
 */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({
	useLocation: (options?: { select?: (location: { pathname: string }) => unknown }) =>
		options?.select ? options.select({ pathname: "/admin" }) : { pathname: "/admin" },
});

let setupState: { data: { required: boolean; tokenRequired: boolean; next: "app" } | null; isLoading: boolean; isError: boolean } = {
	data: { required: false, tokenRequired: false, next: "app" },
	isLoading: false,
	isError: false,
};

function StubRequireAdmin({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}

function StubAdminSidebar() {
	return null;
}

await mock.module("@/components/auth/require-admin", () => ({
	RequireAdmin: StubRequireAdmin,
}));

await mock.module("@/pages/admin/admin-sidebar", () => ({
	AdminSidebar: StubAdminSidebar,
}));

await mock.module("@/client/hooks/use-setup-status", () => ({
	useSetupStatus: () => ({
		...setupState,
		isFetching: false,
		error: null,
		refetch: () => Promise.resolve(),
	}),
}));

await mock.module("@/client/hooks/use-admin-stats", () => ({
	useAdminStats: () => ({ data: undefined }),
}));

await mock.module("@/client/hooks/use-admin-update", () => ({
	useAdminUpdate: () => ({ status: null }),
}));

await mock.module("@/client/hooks/use-admin-plugins", () => ({
	useAdminPlugins: () => ({ plugins: [] }),
}));

const { cleanup, render } = await import("@testing-library/react");
const { default: AdminLayout } = await import("@/pages/admin/admin-layout");

afterEach(() => {
	setupState = { data: { required: false, tokenRequired: false, next: "app" }, isLoading: false, isError: false };
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

function renderLayout() {
	return render(<AdminLayout>page body</AdminLayout>);
}

describe("admin API status badge", () => {
	test("a failed refetch with cached setup data keeps the cached verdict", () => {
		setupState = { data: { required: true, tokenRequired: false, next: "app" }, isLoading: false, isError: true };
		const view = renderLayout();

		expect(view.getByText("Requires configuration")).toBeTruthy();
		expect(view.queryByText("API unavailable")).toBeNull();
	});

	test("a cold setup failure still reports the API as unavailable", () => {
		setupState = { data: null, isLoading: false, isError: true };
		const view = renderLayout();

		expect(view.getByText("API unavailable")).toBeTruthy();
	});
});
