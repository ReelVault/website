import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { BootstrapResponse, Permission } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The admin guard must follow the server's `admin.access` permission. A role
 * string in the payload is not enough: a stale role would otherwise unlock the
 * whole admin area for a user whose permissions were revoked.
 */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");

const navigate = mock((_options: { to: string; replace: boolean }) => undefined);
const router = await import("@tanstack/react-router");

function MockLoadingScreen() {
	return <div data-testid="loading" />;
}

await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => navigate,
}));

await mock.module("@/components/loading-screen", () => ({
	LoadingScreen: MockLoadingScreen,
}));

const { RequireAdmin } = await import("@/components/auth/require-admin");

const originalGet = reelvault.bootstrap.get.bind(reelvault.bootstrap);

function bootstrapFor(role: string, permissions: Permission[]): BootstrapResponse {
	return {
		server: {
			version: "1.4.0",
			apiContractVersion: "1.4.0",
			minWebVersion: "1.4.0",
			status: "ok",
			capabilities: { trickplay: true, downloads: true },
		},
		setup: { required: false, tokenRequired: false, next: "/dashboard" },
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
			capabilities: {},
			profileSelectionRequired: false,
		},
		navigation: { admin: [], user: [], hidden: [], pluginPages: [] },
		preferences: null,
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
	reelvault.bootstrap.get = originalGet;
	unregisterDom();
});

describe("RequireAdmin", () => {
	test("renders the guarded content and stays put for a server-granted admin", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFor("user", ["admin.access"]));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("protected").textContent).toBe("admin content"));

		expect(navigate).not.toHaveBeenCalled();
	});

	test("redirects a regular user to the dashboard without rendering the guarded content", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFor("user", ["playback.play"]));

		const view = renderGuard();
		await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/dashboard", replace: true }));

		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("an admin role without the permission is redirected too", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFor("admin", ["playback.play"]));

		const view = renderGuard();
		await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/dashboard", replace: true }));

		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("shows the loading state and does not redirect while bootstrap is pending", () => {
		reelvault.bootstrap.get = () =>
			new Promise<BootstrapResponse>(() => {
				/* deliberately pending */
			});

		const view = renderGuard();

		expect(view.getByTestId("loading")).toBeTruthy();
		expect(view.queryByTestId("protected")).toBeNull();
		expect(navigate).not.toHaveBeenCalled();
	});
});
