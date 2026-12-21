import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { AccountRole, Permission, ServerCapabilities } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import type { Viewer } from "@/client/hooks/use-viewer";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { viewerFixture } from "@/test-utils/viewer-fixture";
import { restoreViewerStub, stubViewer } from "@/test-utils/viewer-stub";

/**
 * The viewer is the only authorization source: permissions come from the server
 * bootstrap, never from `user.role`. These tests drive the real hook through a
 * mocked set of slice responses and check the composition, the slice query
 * options and that the slice entries are the only viewer cache entries.
 */

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const {
	DISABLED_CAPABILITIES,
	announcementQueryOptions,
	createViewerLoader,
	navigationQueryOptions,
	permissionsQueryOptions,
	serverQueryOptions,
	setupQueryOptions,
	useViewer,
	viewerScopeForPath,
	warmViewer,
} = await import("@/client/hooks/use-viewer");
const { authKeys, viewerKeys } = await import("@/client/utils/query-keys");

function viewerFor(role: AccountRole, permissions: Permission[], capabilities: ServerCapabilities = DISABLED_CAPABILITIES): Viewer {
	return {
		server: {
			version: "1.4.0",
			apiContractVersion: "1.4.0",
			minWebVersion: "1.4.0",
			status: "ok",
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
			capabilities,
			profileSelectionRequired: false,
		},
		navigation: { admin: ["/admin"], user: ["/dashboard"], hidden: [], pluginPages: [] },
	};
}

let activeClient: QueryClient;

function Wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={activeClient}>{children}</QueryClientProvider>;
}

const serializeKey = (queryKey: readonly unknown[]) => JSON.stringify(queryKey);

function rejection(status: number) {
	return new ReelVaultError(status, "rejected", {}, "/v1/server");
}

afterEach(() => {
	cleanup();
});

afterAll(() => {
	restoreViewerStub();
	unregisterDom();
});

describe("viewer slice query options", () => {
	test("every slice keeps its own cache entry instead of a composite viewer entry", () => {
		expect(serverQueryOptions().queryKey).toEqual(viewerKeys.server());
		expect(setupQueryOptions().queryKey).toEqual(viewerKeys.setup());
		expect(announcementQueryOptions().queryKey).toEqual(viewerKeys.announcement());
		expect(permissionsQueryOptions().queryKey).toEqual(viewerKeys.permissions());
		expect(navigationQueryOptions().queryKey).toEqual(viewerKeys.navigation());
		// The identity slice is the shell's shared `/me` entry, not a viewer duplicate.
		expect(permissionsQueryOptions().queryKey).not.toEqual(authKeys.me());
	});

	test("settles on 401/403/404 but retries a network error once", () => {
		const { retry } = permissionsQueryOptions();

		expect(retry(0, rejection(401))).toBe(false);
		expect(retry(0, rejection(403))).toBe(false);
		expect(retry(0, rejection(404))).toBe(false);
		expect(retry(0, new Error("offline"))).toBe(true);
		expect(retry(1, new Error("offline"))).toBe(false);
	});
});

describe("viewer route scope", () => {
	test("the root warm-up skips the session probe on signed-out pages and navigation on the player", () => {
		expect(viewerScopeForPath("/setup")).toBe("public");
		expect(viewerScopeForPath("/auth/login")).toBe("public");
		expect(viewerScopeForPath("/auth/profiles")).toBe("none");
		expect(viewerScopeForPath("/auth/register")).toBe("public");
		expect(viewerScopeForPath("/quick-connect")).toBe("full");
		expect(viewerScopeForPath("/player/movie-1")).toBe("permissions");
		expect(viewerScopeForPath("/dashboard")).toBe("full");
	});
});

describe("viewer loader", () => {
	test("the root warm-up fills every slice from the shared entries", async () => {
		stubViewer(viewerFixture());
		const queryClient = new QueryClient();

		await warmViewer(queryClient, "full");

		expect(queryClient.getQueryData(viewerKeys.server())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.setup())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.announcement())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.permissions())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.navigation())).toBeDefined();
		expect(queryClient.getQueryData(authKeys.me())).toBeDefined();
	});

	test("the public scope warms only the public slices, never probing the session", async () => {
		stubViewer(viewerFixture({ session: null, setup: { required: false, tokenRequired: false, next: "login" } }));
		const queryClient = new QueryClient();

		await warmViewer(queryClient, "public");

		expect(queryClient.getQueryData(viewerKeys.server())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.setup())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.announcement())).toBeDefined();
		expect(queryClient.getQueryData(authKeys.me())).toBeUndefined();
		expect(queryClient.getQueryData(viewerKeys.permissions())).toBeUndefined();
		expect(queryClient.getQueryData(viewerKeys.navigation())).toBeUndefined();
	});

	test("the player scope warms permissions but not navigation", async () => {
		stubViewer(viewerFixture());
		const queryClient = new QueryClient();

		await warmViewer(queryClient, "permissions");

		expect(queryClient.getQueryData(authKeys.me())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.permissions())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.navigation())).toBeUndefined();
	});

	test("a guard can decide between phases without fetching the next phase early", async () => {
		stubViewer(viewerFixture());
		const queryClient = new QueryClient();
		const loader = createViewerLoader(queryClient, { scope: "full" });

		expect((await loader.loadSetup()).next).toBe("app");
		expect((await loader.loadIdentity())?.user?.id).toBe("user-1");
		// The guard decides identity before spending the access reads.
		expect(queryClient.getQueryData(viewerKeys.permissions())).toBeUndefined();

		await loader.loadAccess();

		expect(queryClient.getQueryData(viewerKeys.permissions())).toBeDefined();
		expect(queryClient.getQueryData(viewerKeys.navigation())).toBeDefined();
	});

	test("an anonymous setup answers the identity phase with null and reads no access slices", async () => {
		stubViewer(viewerFixture({ session: null, setup: { required: false, tokenRequired: false, next: "login" } }));
		const queryClient = new QueryClient();
		const loader = createViewerLoader(queryClient, { scope: "full" });

		await loader.loadSetup();

		expect(await loader.loadIdentity()).toBeNull();
		expect(await loader.loadAccess()).toBeNull();
		expect(queryClient.getQueryData(authKeys.me())).toBeUndefined();
		expect(queryClient.getQueryData(viewerKeys.permissions())).toBeUndefined();
	});
});

describe("useViewer", () => {
	test("reads permissions, capabilities and navigation from the slice entries", async () => {
		const capabilities = { ...DISABLED_CAPABILITIES, downloads: true };
		const payload = viewerFor("user", ["playback.play", "playlists.manage.own"], capabilities);
		stubViewer(payload);
		activeClient = new QueryClient();

		const { result } = renderHook(() => useViewer(), { wrapper: Wrapper });
		await waitFor(() => expect(result.current.viewer).not.toBeNull());

		expect(result.current.permissions).toEqual(["playback.play", "playlists.manage.own"]);
		expect(result.current.capabilities).toEqual(capabilities);
		expect(result.current.navigation).toEqual(payload.navigation);
		expect(result.current.setup).toEqual(payload.setup);
		expect(result.current.session).toEqual(payload.session);
		expect(result.current.hasPermission("playback.play")).toBe(true);
		expect(result.current.hasPermission("admin.access")).toBe(false);
		expect(result.current.isAdmin).toBe(false);
	});

	test("composes the viewer from the slice entries only, with no second cache entry", async () => {
		stubViewer(viewerFor("user", ["playback.play"]));
		activeClient = new QueryClient();

		const { result } = renderHook(() => useViewer(), { wrapper: Wrapper });
		await waitFor(() => expect(result.current.viewer).not.toBeNull());

		const viewerEntries = activeClient
			.getQueryCache()
			.findAll({ queryKey: viewerKeys.all })
			.map((query) => query.queryKey);
		const expectedEntries = [
			viewerKeys.server(),
			viewerKeys.setup(),
			viewerKeys.announcement(),
			viewerKeys.permissions(),
			viewerKeys.navigation(),
		].map((queryKey) => serializeKey(queryKey));
		expect(viewerEntries.map((queryKey) => serializeKey(queryKey)).toSorted()).toEqual(expectedEntries.toSorted());
		expect(activeClient.getQueryData(authKeys.me())).toBeDefined();
	});

	test("a user role with the server permission is an admin", async () => {
		stubViewer(viewerFor("user", ["admin.access"]));
		activeClient = new QueryClient();

		const { result } = renderHook(() => useViewer(), { wrapper: Wrapper });
		await waitFor(() => expect(result.current.isAdmin).toBe(true));

		expect(result.current.hasPermission("admin.access")).toBe(true);
	});

	test("an admin role without the server permission is not an admin", async () => {
		stubViewer(viewerFor("admin", ["playback.play"]));
		activeClient = new QueryClient();

		const { result } = renderHook(() => useViewer(), { wrapper: Wrapper });
		await waitFor(() => expect(result.current.viewer).not.toBeNull());

		expect(result.current.session?.user.role).toBe("admin");
		expect(result.current.hasPermission("admin.access")).toBe(false);
		expect(result.current.isAdmin).toBe(false);
	});

	test("a signed-out setup composes an anonymous viewer without probing the session slices", async () => {
		stubViewer(viewerFixture({ session: null, setup: { required: false, tokenRequired: false, next: "login" } }));
		activeClient = new QueryClient();

		const { result } = renderHook(() => useViewer(), { wrapper: Wrapper });
		await waitFor(() => expect(result.current.viewer).not.toBeNull());

		expect(result.current.session).toBeNull();
		expect(result.current.permissions).toEqual([]);
		expect(result.current.capabilities).toEqual({ trickplay: false, downloads: false, cast: false, discovery: false });
		expect(result.current.navigation).toEqual({ admin: [], user: [], hidden: [], pluginPages: [] });
		expect(activeClient.getQueryData(authKeys.me())).toBeUndefined();
		expect(activeClient.getQueryData(viewerKeys.permissions())).toBeUndefined();
		expect(activeClient.getQueryData(viewerKeys.navigation())).toBeUndefined();
	});
});
