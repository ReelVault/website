import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { BootstrapResponse } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { bootstrapFixture, SESSION } from "../bootstrap-fixture";
import { ensureDom, unregisterDom } from "./register-dom";

/** The live auth guard reads the viewer bootstrap, not a separate /me request. */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");

const navigate = mock((_options: { to: string; replace: boolean }) => undefined);
const router = await import("@tanstack/react-router");

function MockLoadingScreen() {
	return <div data-testid="loading" />;
}

function MockAppErrorState({ onRetry }: { onRetry: () => void }) {
	return <button type="button" data-testid="network-error" onClick={onRetry} />;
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

		expect(navigate).not.toHaveBeenCalled();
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
