import { describe, expect, it } from "bun:test";
import type { BootstrapResponse } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { viewerKeys } from "../src/client/utils/query-keys";
import { ensureAuthenticated } from "../src/routes/-auth-guard";
import { loginSearchValidator } from "../src/types/search-params";
import { bootstrapFixture, SESSION } from "./bootstrap-fixture";

function clientWithViewer(viewer: BootstrapResponse): QueryClient {
	const queryClient = new QueryClient();
	queryClient.setQueryData(viewerKeys.bootstrap(), viewer);

	return queryClient;
}

function clientFailingWith(error: Error): QueryClient {
	const queryClient = new QueryClient();
	queryClient.query = () => Promise.reject(error);

	return queryClient;
}

async function redirectTarget(queryClient: QueryClient): Promise<string | null> {
	try {
		await ensureAuthenticated({ queryClient });

		return null;
	} catch (error) {
		if (isRedirect(error)) return String(error.options.to);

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

	it("lets a user with a profile through", async () => {
		expect(await redirectTarget(clientWithViewer(bootstrapFixture()))).toBeNull();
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
});
