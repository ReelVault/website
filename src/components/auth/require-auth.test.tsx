import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { BootstrapResponse } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { bootstrapFixture, SESSION } from "@/test-utils/bootstrap-fixture";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The live auth guard reads the viewer bootstrap, not a separate /me request. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");

const navigate = mock((_options: { to: string; replace: boolean }) => undefined);
const router = await import("@tanstack/react-router");

function MockLoadingScreen() {
	return <div data-testid="loading" />;
}

function MockAppErrorState({ title, onRetry }: { title?: string; onRetry: () => void }) {
	return <button type="button" data-testid="network-error" aria-label={title} onClick={onRetry} />;
}

await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => navigate,
}));

const loadingScreenModule = await import("@/components/loading-screen");
const appStatesModule = await import("@/components/app-states");

await mock.module("@/components/loading-screen", () => ({
	...loadingScreenModule,
	LoadingScreen: MockLoadingScreen,
}));

await mock.module("@/components/app-states", () => ({
	...appStatesModule,
	AppErrorState: MockAppErrorState,
}));

const { RequireAuth } = await import("@/components/auth/require-auth");

const originalGet = reelvault.bootstrap.get.bind(reelvault.bootstrap);

function renderGuard(requireProfile = true) {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<RequireAuth requireProfile={requireProfile}>
				<div data-testid="protected">protected content</div>
			</RequireAuth>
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

describe("RequireAuth", () => {
	test("renders children for a session with a profile", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFixture());

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("protected").textContent).toBe("protected content"));

		expect(navigate).not.toHaveBeenCalled();
	});

	test("sends a signed-out visitor to login", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFixture({ session: null }));

		const view = renderGuard();
		await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/auth/login", replace: true }));

		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("sends a session without a profile to profile selection", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFixture({ session: { ...SESSION, profile: null } }));

		const view = renderGuard();
		await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/auth/profiles", replace: true }));

		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("keeps a network failure visible with a retry instead of redirecting", async () => {
		reelvault.bootstrap.get = () => Promise.reject(new Error("offline"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("network-error")).toBeTruthy(), { timeout: 4000 });

		expect(view.getByTestId("network-error").getAttribute("aria-label")).toBe(m.auth_server_unreachable_title());
		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("never shows a password form when the server is unreachable", async () => {
		reelvault.bootstrap.get = () => Promise.reject(new Error("offline"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("network-error")).toBeTruthy(), { timeout: 4000 });

		expect(view.container.querySelector("form")).toBeNull();
		expect(view.container.querySelector('input[type="password"]')).toBeNull();
		expect(view.queryByRole("textbox")).toBeNull();
	});

	test("sends an expired session to login with a translated reason", async () => {
		reelvault.bootstrap.get = () => Promise.reject(new ReelVaultError(401, "Unauthorized", null, "/v1/bootstrap"));

		const view = renderGuard();
		await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/auth/login", search: { reason: "session_expired" }, replace: true }));

		expect(view.queryByTestId("network-error")).toBeNull();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("shows a no-access screen with a back action on a settled 403", async () => {
		reelvault.bootstrap.get = () => Promise.reject(new ReelVaultError(403, "Forbidden", null, "/v1/bootstrap"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByText(m.auth_no_access_title())).toBeTruthy(), { timeout: 4000 });

		expect(view.getByRole("button", { name: m.common_back() })).toBeTruthy();
		expect(view.queryByTestId("network-error")).toBeNull();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("shows the loading state while bootstrap is pending", () => {
		reelvault.bootstrap.get = () =>
			new Promise<BootstrapResponse>(() => {
				/* deliberately pending */
			});

		const view = renderGuard();

		expect(view.getByTestId("loading")).toBeTruthy();
		expect(navigate).not.toHaveBeenCalled();
	});
});
