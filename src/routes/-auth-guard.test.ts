import { afterAll, describe, expect, it } from "bun:test";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { reelvault } from "@/client/client";
import { warmViewer } from "@/client/hooks/use-viewer";
import { authKeys, viewerKeys } from "@/client/utils/query-keys";
import { type EnsureAuthenticatedOptions, ensureAuthenticated } from "@/routes/-auth-guard";
import { bootstrapFixture, SESSION } from "@/test-utils/bootstrap-fixture";
import { restoreViewerStub, stubViewer } from "@/test-utils/viewer-stub";
import { loginSearchValidator } from "@/types/search-params";

/**
 * Thin router-integration tests for the shared decision: the verdict matrix
 * itself is pinned in `src/utils/auth-outcome.test.ts`; these cases only
 * prove `beforeLoad` turns outcomes into the right redirects (and rethrows
 * the refusals the route error screen renders).
 */

afterAll(() => {
	restoreViewerStub();
});

function clientWithViewer(viewer: ReturnType<typeof bootstrapFixture>): QueryClient {
	const queryClient = new QueryClient();
	queryClient.setQueryData(viewerKeys.setup(), viewer.setup);
	queryClient.setQueryData(authKeys.me(), {
		session: null,
		user: viewer.session?.user ?? null,
		profile: viewer.session?.profile ?? null,
	});
	queryClient.setQueryData(viewerKeys.permissions(), {
		permissions: viewer.session?.permissions ?? [],
		capabilities: viewer.session?.capabilities ?? {},
		profileSelectionRequired: viewer.session?.profileSelectionRequired ?? false,
	});
	queryClient.setQueryData(viewerKeys.navigation(), viewer.navigation);

	return queryClient;
}

function clientFailingWith(error: Error): QueryClient {
	const queryClient = new QueryClient();
	queryClient.query = () => Promise.reject(error);

	return queryClient;
}

async function redirectTarget(
	queryClient: QueryClient,
	locationHref?: string,
	options?: EnsureAuthenticatedOptions,
): Promise<string | null> {
	try {
		await ensureAuthenticated({ queryClient }, "full", locationHref, options);

		return null;
	} catch (error) {
		if (isRedirect(error)) return String(error.options.to);

		throw error;
	}
}

async function redirectOptions(
	queryClient: QueryClient,
	locationHref?: string,
	options?: EnsureAuthenticatedOptions,
): Promise<{ to: unknown; search: unknown } | null> {
	try {
		await ensureAuthenticated({ queryClient }, "full", locationHref, options);

		return null;
	} catch (error) {
		if (isRedirect(error)) return { to: error.options.to, search: error.options.search };

		throw error;
	}
}

describe("login reason search param", () => {
	it("accepts only the session-expired reason and keeps the redirect", () => {
		expect(loginSearchValidator({ reason: "session_expired", redirect: "/history" })).toEqual({
			reason: "session_expired",
			redirect: "/history",
		});
		expect(loginSearchValidator({ reason: "offline" })).toEqual({});
	});
});

describe("ensureAuthenticated (protected route guard)", () => {
	it("sends a signed-out visitor to the login page", async () => {
		expect(await redirectTarget(clientWithViewer(bootstrapFixture({ session: null })))).toBe("/auth/login");
	});

	it("sends a signed-in user without a profile to profile selection", async () => {
		expect(await redirectTarget(clientWithViewer(bootstrapFixture({ session: { ...SESSION, profile: null } })))).toBe("/auth/profiles");
	});

	it("carries the requested deep link through login and profile selection", async () => {
		expect(await redirectOptions(clientWithViewer(bootstrapFixture({ session: null })), "/history?tab=all")).toEqual({
			to: "/auth/login",
			search: { redirect: "/history?tab=all" },
		});
		expect(await redirectOptions(clientWithViewer(bootstrapFixture({ session: { ...SESSION, profile: null } })), "/admin/media")).toEqual({
			to: "/auth/profiles",
			search: { redirect: "/admin/media" },
		});
		expect(await redirectOptions(clientFailingWith(new ReelVaultError(401, "Unauthorized", null, "/v1/bootstrap")), "/player/abc")).toEqual(
			{ to: "/auth/login", search: { reason: "session_expired", redirect: "/player/abc" } },
		);
	});

	it("drops a non-internal requested location instead of echoing it as redirect", async () => {
		expect(await redirectOptions(clientWithViewer(bootstrapFixture({ session: null })), "https://evil.example/phish")).toEqual({
			to: "/auth/login",
			search: undefined,
		});
		expect(await redirectOptions(clientWithViewer(bootstrapFixture({ session: { ...SESSION, profile: null } })), "//evil.example")).toEqual(
			{
				to: "/auth/profiles",
				search: undefined,
			},
		);
	});

	it("lets a user with a profile through", async () => {
		expect(await redirectTarget(clientWithViewer(bootstrapFixture()))).toBeNull();
	});

	it("sends a setup-login visitor to plain login without reading /me", async () => {
		const queryClient = new QueryClient();
		queryClient.setQueryData(viewerKeys.setup(), { required: false, tokenRequired: false, next: "login" });

		let caught: unknown = null;
		try {
			await ensureAuthenticated({ queryClient });
		} catch (error) {
			caught = error;
		}

		expect(isRedirect(caught)).toBe(true);
		if (isRedirect(caught)) {
			expect(String(caught.options.to)).toBe("/auth/login");
			// Plain redirect: no session_expired reason (the expired notice is only
			// for a 401 underneath a setup state that still expects a session).
			expect(caught.options.search).toBeUndefined();
		}
	});

	it("permissions mode does not await navigation", async () => {
		let navigationCalls = 0;
		reelvault.me.getNavigation = () => {
			navigationCalls += 1;

			return Promise.resolve(bootstrapFixture().navigation);
		};
		const queryClient = clientWithViewer(bootstrapFixture());
		// Drop the seeded navigation entry so only the guard's own reads count.
		queryClient.removeQueries({ queryKey: viewerKeys.navigation() });

		await ensureAuthenticated({ queryClient }, "permissions");

		expect(navigationCalls).toBe(0);
		restoreViewerStub();
	});

	it("treats a rejected bootstrap (401) as an expired session", async () => {
		expect(await redirectTarget(clientFailingWith(new ReelVaultError(401, "Unauthorized", null, "/v1/bootstrap")))).toBe("/auth/login");
	});

	it("does not send a 403 refusal to the login form", async () => {
		const denial = new ReelVaultError(403, "Forbidden", null, "/v1/bootstrap");

		const outcome = await redirectTarget(clientFailingWith(denial)).then(
			(target) => ({ redirectedTo: target }),
			(error: unknown) => ({ thrown: error }),
		);

		expect(outcome).toEqual({ thrown: denial });
	});

	it("does not bounce a valid session to login when the server fails", async () => {
		const serverError = new ReelVaultError(503, "Service Unavailable", null, "/v1/bootstrap");

		const outcome = await redirectTarget(clientFailingWith(serverError)).then(
			(target) => ({ redirectedTo: target }),
			(error: unknown) => ({ thrown: error }),
		);

		expect(outcome).toEqual({ thrown: serverError });
	});

	it("bounces a non-admin away from admin before the route renders", async () => {
		const regular = bootstrapFixture({ session: { ...SESSION, permissions: ["playback.play"] } });

		expect(await redirectTarget(clientWithViewer(regular), "/admin/media", { requireProfile: true, requireAdmin: true })).toBe(
			"/dashboard",
		);
	});

	it("lets a server-granted admin through the admin guard", async () => {
		const admin = bootstrapFixture({ session: { ...SESSION, permissions: ["admin.access"] } });

		expect(await redirectTarget(clientWithViewer(admin), "/admin/media", { requireProfile: true, requireAdmin: true })).toBeNull();
	});

	it("does not let an admin role string substitute for the permission", async () => {
		const roleOnly = bootstrapFixture({ session: { ...SESSION, user: { ...SESSION.user, role: "admin" }, permissions: [] } });

		expect(await redirectTarget(clientWithViewer(roleOnly), "/admin", { requireProfile: true, requireAdmin: true })).toBe("/dashboard");
	});

	it("reuses the slices the root warm-up already loaded instead of reading them again", async () => {
		stubViewer(bootstrapFixture());
		const queryClient = new QueryClient();
		await warmViewer(queryClient, "full");

		let permissionReads = 0;
		const permissionsRead = reelvault.me.getPermissions.bind(reelvault.me);
		reelvault.me.getPermissions = () => {
			permissionReads += 1;

			return permissionsRead();
		};

		expect(await redirectTarget(queryClient)).toBeNull();
		expect(permissionReads).toBe(0);
		reelvault.me.getPermissions = permissionsRead;
	});
});
