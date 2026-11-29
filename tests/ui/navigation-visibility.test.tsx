import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { BootstrapResponse } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { profileKeys } from "@/client/utils/query-keys";
import { ADMIN_NAVIGATION, bootstrapFixture, PREFERENCES, SESSION, USER_NAVIGATION } from "../bootstrap-fixture";
import { currentProfileState } from "./current-profile-state";
import { ensureDom, unregisterDom } from "./register-dom";

/** Menu visibility comes from the server's viewer, never from `user.role`. */

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({
	...router,
	useLocation: () => ({ pathname: "/dashboard" }),
	useNavigate: () => mock(),
	useRouter: () => ({ invalidate: mock() }),
}));

// Keep every other export intact: Bun's module mocks are shared by later test files.
const authHooks = await import("@/client/hooks/use-auth");
const profileHooks = await import("@/client/hooks/use-current-profile");
const pluginUiHooks = await import("@/client/hooks/use-plugin-ui");

await mock.module("@/client/hooks/use-auth", () => ({
	...authHooks,
	useLogout: () => ({ mutateAsync: () => Promise.resolve(), isPending: false }),
}));

await mock.module("@/client/hooks/use-current-profile", () => ({
	...profileHooks,
	useCurrentUser: () => ({
		user: { id: "user-1", role: "admin" },
		profile: currentProfileState.profile ?? { id: "profile-1", name: "Test Profile" },
	}),
}));

await mock.module("@/client/hooks/use-plugin-ui", () => ({
	...pluginUiHooks,
	usePluginNavPages: () => ({ pages: [], isLoading: false, isError: false }),
}));

const { useViewer } = await import("@/client/hooks/use-viewer");
const { useNavbarEntries } = await import("@/components/navbar/use-navbar-entries");
const { useProfileMenu } = await import("@/components/navbar/use-profile-menu");

const originalGet = reelvault.bootstrap.get.bind(reelvault.bootstrap);
let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function setViewer(viewer: BootstrapResponse) {
	reelvault.bootstrap.get = () => Promise.resolve(viewer);
}

async function settleViewer() {
	const viewer = renderHook(() => useViewer(), { wrapper });
	await waitFor(() => expect(viewer.result.current.viewer).not.toBeNull());
}

beforeEach(() => {
	queryClient = new QueryClient();
	// Pre-seed the profile preference entry so no background request outlives the test.
	queryClient.setQueryData(profileKeys.preferences("profile-1"), PREFERENCES);
});

afterEach(() => {
	cleanup();
	currentProfileState.profile = null;
});

afterAll(async () => {
	reelvault.bootstrap.get = originalGet;
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

describe("viewer-driven navigation", () => {
	test("admin session sees every mapped user page and the admin panel link", async () => {
		setViewer(
			bootstrapFixture({
				navigation: ADMIN_NAVIGATION,
				session: { ...SESSION, permissions: ["admin.access", "playback.play", "watchlist.manage.own"] },
			}),
		);
		await settleViewer();

		const nav = renderHook(() => useNavbarEntries(), { wrapper });
		await waitFor(() => expect(nav.result.current.core.length).toBeGreaterThan(0));
		expect(nav.result.current.core.map((entry) => entry.href)).toEqual([
			"/dashboard",
			"/movies",
			"/series",
			"/collections",
			"/watchlist",
			"/discovery",
		]);

		const menu = renderHook(() => useProfileMenu(), { wrapper });
		await waitFor(() => expect(menu.result.current.links.some((link) => link.to === "/admin")).toBe(true));
	});

	test("a user session loses routes the server omits or hides, and gets no admin link", async () => {
		setViewer(
			bootstrapFixture({
				navigation: { ...USER_NAVIGATION, user: ["home"], hidden: [...USER_NAVIGATION.hidden, "collections", "watchlist"] },
				session: { ...SESSION, permissions: ["playback.play"] },
			}),
		);
		await settleViewer();

		const nav = renderHook(() => useNavbarEntries(), { wrapper });
		await waitFor(() => expect(nav.result.current.core.map((entry) => entry.href)).toEqual(["/dashboard"]));

		const menu = renderHook(() => useProfileMenu(), { wrapper });
		await waitFor(() => expect(menu.result.current.links.length).toBeGreaterThan(0));
		expect(menu.result.current.links.some((link) => link.to === "/admin")).toBe(false);
	});

	test("an admin role without the admin.access permission gets no admin link", async () => {
		setViewer(
			bootstrapFixture({
				navigation: USER_NAVIGATION,
				session: { ...SESSION, user: { ...SESSION.user, role: "admin" }, permissions: ["playback.play"] },
			}),
		);
		await settleViewer();

		const menu = renderHook(() => useProfileMenu(), { wrapper });
		await waitFor(() => expect(menu.result.current.links.length).toBeGreaterThan(0));
		expect(menu.result.current.links.some((link) => link.to === "/admin")).toBe(false);
	});
});
