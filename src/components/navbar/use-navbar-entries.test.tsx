import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { CORE_POLICY_RULE_KEYS } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { reelvault } from "@/client/client";
import type { Viewer } from "@/client/hooks/use-viewer";
import { profileKeys } from "@/client/utils/query-keys";
import { currentProfileState } from "@/test-utils/current-profile-state";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { ADMIN_NAVIGATION, PREFERENCES, SESSION, USER_NAVIGATION, viewerFixture } from "@/test-utils/viewer-fixture";
import { restoreViewerStub, stubViewer } from "@/test-utils/viewer-stub";

/** Menu visibility comes from the server's viewer, never from `user.role`. */

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");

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

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function setViewer(viewer: Viewer) {
	stubViewer(viewer);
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

afterAll(() => {
	restoreViewerStub();
});
registerDomSuite();

describe("viewer-driven navigation", () => {
	test("admin session sees every mapped user page and the admin panel link", async () => {
		setViewer(
			viewerFixture({
				navigation: ADMIN_NAVIGATION,
				session: { ...SESSION, permissions: ["admin.access", "playback.play", "playlists.manage.own"] },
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
			viewerFixture({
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

	test("profile menu shows /remote only while the server offers the remote navigation id", async () => {
		setViewer(
			viewerFixture({
				navigation: { ...USER_NAVIGATION, user: [...USER_NAVIGATION.user, "remote"] },
				session: { ...SESSION, permissions: ["playback.play"] },
			}),
		);
		await settleViewer();

		const menu = renderHook(() => useProfileMenu(), { wrapper });
		await waitFor(() => expect(menu.result.current.links.some((link) => link.to === "/remote")).toBe(true));
	});

	test("profile menu hides /remote when the server hides or omits the remote navigation id", async () => {
		setViewer(
			viewerFixture({
				navigation: { ...USER_NAVIGATION, hidden: [...USER_NAVIGATION.hidden, "remote"] },
				session: { ...SESSION, permissions: ["playback.play"] },
			}),
		);
		await settleViewer();

		const menu = renderHook(() => useProfileMenu(), { wrapper });
		await waitFor(() => expect(menu.result.current.links.length).toBeGreaterThan(0));
		expect(menu.result.current.links.some((link) => link.to === "/remote")).toBe(false);
	});

	test("profile menu hides /remote when the server lists it as both offered and hidden", async () => {
		setViewer(
			viewerFixture({
				navigation: {
					...USER_NAVIGATION,
					user: [...USER_NAVIGATION.user, "remote"],
					hidden: [...USER_NAVIGATION.hidden, "remote"],
				},
				session: { ...SESSION, permissions: ["playback.play"] },
			}),
		);
		await settleViewer();

		const menu = renderHook(() => useProfileMenu(), { wrapper });
		await waitFor(() => expect(menu.result.current.links.length).toBeGreaterThan(0));
		expect(menu.result.current.links.some((link) => link.to === "/remote")).toBe(false);
	});

	test("profile menu keeps /remote while navigation is unavailable (offline fallback)", () => {
		setViewer(
			viewerFixture({
				navigation: { ...USER_NAVIGATION, user: [...USER_NAVIGATION.user, "remote"] },
				session: { ...SESSION, permissions: ["playback.play"] },
			}),
		);
		// A navigation read that never settles leaves the slice null in the hook.
		reelvault.me.getNavigation = () =>
			new Promise<never>(() => {
				// Never settles: navigation stays unavailable for the hook.
			});

		const menu = renderHook(() => useProfileMenu(), { wrapper });
		expect(menu.result.current.links.some((link) => link.to === "/remote")).toBe(true);
	});

	test("an admin role without the admin.access permission gets no admin link", async () => {
		setViewer(
			viewerFixture({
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

/** The shared profile menu hands the bootstrap policy of the active profile to both navbar variants. */
describe("profile-policy-menu", () => {
	describe("navbar profile menu policy", () => {
		test("exposes the active profile's policy from bootstrap", async () => {
			const policy = { id: "policy-kids", name: "Junior", rules: { [CORE_POLICY_RULE_KEYS.blockPlayback]: true } };
			setViewer(
				viewerFixture({
					session: { ...SESSION, profile: { ...SESSION.profile, policy } },
				}),
			);
			await settleViewer();

			const menu = renderHook(() => useProfileMenu(), { wrapper });
			await waitFor(() =>
				expect(menu.result.current.policy).toEqual({
					id: "policy-kids",
					name: "Junior",
					rules: { [CORE_POLICY_RULE_KEYS.blockPlayback]: true },
				}),
			);
		});

		test("a visitor without a session has no policy", async () => {
			setViewer(viewerFixture({ session: null }));
			await settleViewer();

			const menu = renderHook(() => useProfileMenu(), { wrapper });
			expect(menu.result.current.policy).toBeNull();
		});
	});
});
