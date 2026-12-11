import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type { BootstrapResponse, Permission } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The viewer is the only authorization source: permissions come from the server
 * bootstrap, never from `user.role`. These tests drive the real hook through a
 * mocked bootstrap response and check both the permission helpers and the query
 * options (key factory and retry policy).
 */

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { viewerQueryOptions, useViewer } = await import("@/client/hooks/use-viewer");
const { authKeys, viewerKeys } = await import("@/client/utils/query-keys");

const originalGet = reelvault.bootstrap.get.bind(reelvault.bootstrap);

function bootstrapFor(role: string, permissions: Permission[], capabilities: Record<string, boolean> = {}): BootstrapResponse {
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
			capabilities,
			profileSelectionRequired: false,
		},
		navigation: { admin: ["/admin"], user: ["/dashboard"], hidden: [], pluginPages: [] },
		preferences: null,
	};
}

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

function rejection(status: number) {
	return new ReelVaultError(status, "rejected", {}, "/v1/bootstrap");
}

afterEach(() => {
	cleanup();
});

afterAll(() => {
	reelvault.bootstrap.get = originalGet;
	unregisterDom();
});

describe("viewer query options", () => {
	test("uses the viewer key factory, distinct from the /me cache entry", () => {
		expect(viewerQueryOptions().queryKey).toEqual(viewerKeys.bootstrap());
		expect(viewerQueryOptions().queryKey).not.toEqual(authKeys.me());
	});

	test("settles on 401/403/404 but retries a network error once", () => {
		const { retry } = viewerQueryOptions();

		expect(retry(0, rejection(401))).toBe(false);
		expect(retry(0, rejection(403))).toBe(false);
		expect(retry(0, rejection(404))).toBe(false);
		expect(retry(0, new Error("offline"))).toBe(true);
		expect(retry(1, new Error("offline"))).toBe(false);
	});
});

describe("useViewer", () => {
	test("reads permissions, capabilities and navigation from the bootstrap payload", async () => {
		const payload = bootstrapFor("user", ["playback.play", "watchlist.manage.own"], { downloads: true });
		reelvault.bootstrap.get = () => Promise.resolve(payload);

		const { result } = renderHook(() => useViewer(), { wrapper });
		await waitFor(() => expect(result.current.viewer).not.toBeNull());

		expect(result.current.permissions).toEqual(["playback.play", "watchlist.manage.own"]);
		expect(result.current.capabilities).toEqual({ downloads: true });
		expect(result.current.navigation).toEqual(payload.navigation);
		expect(result.current.setup).toEqual(payload.setup);
		expect(result.current.session).toEqual(payload.session);
		expect(result.current.hasPermission("playback.play")).toBe(true);
		expect(result.current.hasPermission("admin.access")).toBe(false);
		expect(result.current.isAdmin).toBe(false);
	});

	test("a user role with the server permission is an admin", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFor("user", ["admin.access"]));

		const { result } = renderHook(() => useViewer(), { wrapper });
		await waitFor(() => expect(result.current.isAdmin).toBe(true));

		expect(result.current.hasPermission("admin.access")).toBe(true);
	});

	test("an admin role without the server permission is not an admin", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFor("admin", ["playback.play"]));

		const { result } = renderHook(() => useViewer(), { wrapper });
		await waitFor(() => expect(result.current.viewer).not.toBeNull());

		expect(result.current.session?.user.role).toBe("admin");
		expect(result.current.hasPermission("admin.access")).toBe(false);
		expect(result.current.isAdmin).toBe(false);
	});
});
