import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { AccountRole, MePermissions, Permission } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { Viewer } from "@/client/hooks/use-viewer";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { restoreViewerStub, stubViewer, stubViewerFailure } from "@/test-utils/viewer-stub";

/**
 * Thin rendering tests for the live demotion check. Entry to `/admin` is
 * decided by the route's `beforeLoad` (see `-auth-guard.test.ts`); the
 * verdict matrix lives in `auth-outcome.test.ts`. Here: a permissions
 * change while the area is open renders the same outcome `beforeLoad`
 * would have produced.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");

const navigate = mock((_options: { to: string; replace: boolean }) => undefined);
const router = await import("@tanstack/react-router");

function MockLoadingScreen() {
	return <div data-testid="loading" />;
}

function MockNavigate({ to }: { to: string }) {
	return <div data-testid="navigate" data-to={to} />;
}

await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => navigate,
	useLocation: () => ({ href: "/admin/media" }),
	Navigate: MockNavigate,
}));

await mock.module("@/components/loading-screen", () => ({
	LoadingScreen: MockLoadingScreen,
}));

const { RequireAdmin } = await import("@/components/auth/require-admin");

function viewerFor(role: AccountRole, permissions: Permission[]): Viewer {
	return {
		server: {
			version: "1.4.0",
			apiContractVersion: "1.4.0",
			minWebVersion: "1.4.0",
			status: "ok",
			capabilities: { trickplay: true, downloads: true, cast: false, discovery: false },
		},
		setup: { required: false, tokenRequired: false, next: "app" },
		session: {
			user: {
				id: "user-1",
				name: "Test User",
				email: "test@example.com",
				emailVerified: true,
				image: null,
				role,
				twoFactorEnabled: false,
				createdAt: "2026-01-01T00:00:00.000Z",
				updatedAt: "2026-01-01T00:00:00.000Z",
			},
			profile: null,
			permissions,
			capabilities: { trickplay: true, downloads: true, cast: true, discovery: true },
			profileSelectionRequired: false,
		},
		navigation: { admin: [], user: [], hidden: [], pluginPages: [] },
	};
}

function renderGuard() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<RequireAdmin>
				<div data-testid="protected">admin content</div>
			</RequireAdmin>
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	navigate.mockClear();
});

afterAll(() => {
	restoreViewerStub();
	unregisterDom();
});

describe("RequireAdmin", () => {
	test("renders the guarded content and stays put for a server-granted admin", async () => {
		stubViewer(viewerFor("user", ["admin.access"]));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("protected").textContent).toBe("admin content"));

		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("navigate")).toBeNull();
	});

	test("renders the dashboard redirect for a demoted user without rendering the guarded content", async () => {
		stubViewer(viewerFor("user", ["playback.play"]));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("navigate").getAttribute("data-to")).toBe("/dashboard"));

		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("renders the no-access screen on a settled 403 read failure", async () => {
		stubViewerFailure(new ReelVaultError(403, "Forbidden", null, "/v1/me/permissions"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByText(m.auth_no_access_title())).toBeTruthy(), { timeout: 4000 });

		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("renders the server-unreachable screen on a network failure instead of bouncing", async () => {
		stubViewerFailure(new Error("offline"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByText(m.auth_server_unreachable_title())).toBeTruthy(), { timeout: 4000 });

		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("navigate")).toBeNull();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("shows the loading state and does not redirect while permissions are pending", () => {
		reelvault.me.getPermissions = () =>
			new Promise<MePermissions>(() => {
				/* deliberately pending */
			});

		const view = renderGuard();

		expect(view.getByTestId("loading")).toBeTruthy();
		expect(view.queryByTestId("protected")).toBeNull();
		expect(view.queryByTestId("navigate")).toBeNull();
		expect(navigate).not.toHaveBeenCalled();
	});
});
