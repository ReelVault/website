import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { SessionResponse, SetupState } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { authKeys } from "@/client/utils/query-keys";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { bootstrapFixture, SESSION } from "@/test-utils/bootstrap-fixture";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { restoreViewerStub, stubViewer, stubViewerFailure } from "@/test-utils/viewer-stub";

/**
 * Thin rendering tests for the live layout guard: the verdict matrix is
 * pinned in `src/utils/auth-outcome.test.ts` and the router redirects in
 * `src/routes/-auth-guard.test.ts`. Here only the mapping from outcome to
 * rendered screen is proven — notably that the guard renders (children,
 * state screen, declarative `<Navigate>`) and never navigates from an
 * effect.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");

const navigate = mock((_options: { to: string; replace: boolean }) => undefined);
const router = await import("@tanstack/react-router");

function MockLoadingScreen() {
	return <div data-testid="loading" />;
}

function MockAppErrorState({ title, onRetry }: { title?: string; onRetry: () => void }) {
	return <button type="button" data-testid="network-error" aria-label={title} onClick={onRetry} />;
}

function MockNavigate({ to, search }: { to: string; search?: unknown }) {
	return <div data-testid="navigate" data-to={to} data-search={JSON.stringify(search ?? null)} />;
}

await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => navigate,
	useLocation: () => ({ href: "/protected?from=test" }),
	Navigate: MockNavigate,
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

function renderGuard(requireProfile = true, client = new QueryClient()) {
	return render(
		<QueryClientProvider client={client}>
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
	restoreViewerStub();
	unregisterDom();
});

describe("RequireAuth", () => {
	test("renders children for a session with a profile", async () => {
		stubViewer(bootstrapFixture());

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("protected").textContent).toBe("protected content"));

		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("navigate")).toBeNull();
	});

	test("renders a declarative redirect to login for a signed-out visitor", async () => {
		stubViewer(bootstrapFixture({ session: null }));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("navigate").getAttribute("data-to")).toBe("/auth/login"));

		expect(JSON.parse(view.getByTestId("navigate").getAttribute("data-search") ?? "null")).toEqual({ redirect: "/protected?from=test" });
		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("renders a declarative redirect to profile selection without a profile", async () => {
		stubViewer(bootstrapFixture({ session: { ...SESSION, profile: null } }));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("navigate").getAttribute("data-to")).toBe("/auth/profiles"));

		expect(JSON.parse(view.getByTestId("navigate").getAttribute("data-search") ?? "null")).toEqual({ redirect: "/protected?from=test" });
		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("keeps a network failure visible with a retry instead of redirecting", async () => {
		stubViewerFailure(new Error("offline"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("network-error")).toBeTruthy(), { timeout: 4000 });

		expect(view.getByTestId("network-error").getAttribute("aria-label")).toBe(m.auth_server_unreachable_title());
		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("navigate")).toBeNull();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("never shows a password form when the server is unreachable", async () => {
		stubViewerFailure(new Error("offline"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("network-error")).toBeTruthy(), { timeout: 4000 });

		expect(view.container.querySelector("form")).toBeNull();
		expect(view.container.querySelector('input[type="password"]')).toBeNull();
		expect(view.queryByRole("textbox")).toBeNull();
	});

	test("renders a declarative redirect to login with a reason for an expired session", async () => {
		stubViewerFailure(new ReelVaultError(401, "Unauthorized", null, "/v1/server"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByTestId("navigate").getAttribute("data-to")).toBe("/auth/login"));

		expect(JSON.parse(view.getByTestId("navigate").getAttribute("data-search") ?? "null")).toEqual({
			reason: "session_expired",
			redirect: "/protected?from=test",
		});
		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("network-error")).toBeNull();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("shows a no-access screen with a back action on a settled 403", async () => {
		stubViewerFailure(new ReelVaultError(403, "Forbidden", null, "/v1/server"));

		const view = renderGuard();
		await waitFor(() => expect(view.getByText(m.auth_no_access_title())).toBeTruthy(), { timeout: 4000 });

		expect(navigate).not.toHaveBeenCalled();
		fireEvent.click(view.getByRole("button", { name: m.common_back() }));
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard", replace: true });
		expect(view.queryByTestId("network-error")).toBeNull();
		expect(view.queryByTestId("protected")).toBeNull();
	});

	test("a network failure on a background revalidation keeps the app mounted for a cached session", async () => {
		stubViewer(bootstrapFixture());
		const client = new QueryClient();
		const view = renderGuard(true, client);
		await waitFor(() => expect(view.getByTestId("protected").textContent).toBe("protected content"));

		reelvault.me.get = () => Promise.reject(new Error("offline"));
		await client.invalidateQueries({ queryKey: authKeys.me() });

		// The revalidation failure must not replace the tree while the cached
		// authorization is still known; the next reconnect/resync revalidates.
		expect(view.getByTestId("protected")).toBeTruthy();
		expect(view.queryByTestId("network-error")).toBeNull();
		expect(navigate).not.toHaveBeenCalled();
	});

	test("an expired session still redirects even with a cached user", async () => {
		stubViewer(bootstrapFixture());
		const client = new QueryClient();
		const view = renderGuard(true, client);
		await waitFor(() => expect(view.getByTestId("protected").textContent).toBe("protected content"));

		reelvault.me.get = () => Promise.reject(new ReelVaultError(401, "Unauthorized", null, "/v1/server"));
		await client.invalidateQueries({ queryKey: authKeys.me() });

		await waitFor(() => {
			const target = view.getByTestId("navigate");
			expect(target.dataset.to).toBe("/auth/login");
			expect(JSON.parse(target.dataset.search ?? "null")).toEqual({ reason: "session_expired", redirect: "/protected?from=test" });
		});
		expect(view.queryByTestId("network-error")).toBeNull();
	});

	test("shows the loading state while bootstrap is pending", () => {
		reelvault.setup.get = () =>
			new Promise<SetupState>(() => {
				/* deliberately pending */
			});
		reelvault.me.get = () =>
			new Promise<SessionResponse>(() => {
				/* deliberately pending */
			});

		const view = renderGuard();

		expect(view.getByTestId("loading")).toBeTruthy();
		expect(navigate).not.toHaveBeenCalled();
		expect(view.queryByTestId("navigate")).toBeNull();
	});
});
