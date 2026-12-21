import { describe, expect, it } from "bun:test";

import type { SetupState } from "@reelvault/sdk";
import { NetworkError, ReelVaultError, TimeoutError } from "@reelvault/sdk/client";

import { TimeoutError as GuardTimeoutError } from "@/lib/with-timeout";
import { SESSION } from "@/test-utils/viewer-fixture";
import { resolveAuthOutcome } from "@/utils/auth-outcome";

/**
 * The shared authorization decision, pinned once. The router guard and the
 * layout guards both consume `resolveAuthOutcome`; their own suites only
 * prove the plumbing (redirect thrown / screen rendered), not the matrix.
 */

const setupApp: SetupState = { required: false, tokenRequired: false, next: "app" };
const setupLogin: SetupState = { required: false, tokenRequired: false, next: "login" };
const setupFirstRun: SetupState = { required: true, tokenRequired: false, next: "setup" };

const signedIn = { user: SESSION.user, profile: SESSION.profile };
const signedOut = { user: null, profile: null };
const withoutProfile = { user: SESSION.user, profile: null };

const unauthorized = new ReelVaultError(401, "Unauthorized", null, "/v1/me");
const forbidden = new ReelVaultError(403, "Forbidden", null, "/v1/me");
const unavailable = new ReelVaultError(503, "Service Unavailable", null, "/v1/me");

describe("resolveAuthOutcome", () => {
	it("allows a signed-in user with a profile", () => {
		expect(resolveAuthOutcome({ setup: setupApp, me: signedIn, permissions: [], requireProfile: true })).toEqual({ kind: "ok" });
	});

	it("treats unloaded slices as undecided, not signed out", () => {
		expect(resolveAuthOutcome({})).toEqual({ kind: "ok" });
		expect(resolveAuthOutcome({ setup: setupApp })).toEqual({ kind: "ok" });
		expect(resolveAuthOutcome({ me: { user: SESSION.user, profile: SESSION.profile }, requireAdmin: true })).toEqual({ kind: "ok" });
	});

	it("sends a settled setup login/setup answer to plain login", () => {
		expect(resolveAuthOutcome({ setup: setupLogin })).toEqual({ kind: "login", redirect: { to: "/auth/login" } });
		expect(resolveAuthOutcome({ setup: setupFirstRun })).toEqual({ kind: "login", redirect: { to: "/auth/login" } });
	});

	it("lets the setup answer win over a 401 underneath it", () => {
		// The settled signed-out answer must not be reclassified as expired:
		// plain login carries no session_expired reason.
		expect(resolveAuthOutcome({ setup: setupLogin, me: signedOut, error: unauthorized })).toEqual({
			kind: "login",
			redirect: { to: "/auth/login" },
		});
	});

	it("classifies a 401 read failure as an expired session with the login reason", () => {
		expect(resolveAuthOutcome({ setup: setupApp, error: unauthorized })).toEqual({
			kind: "expired",
			redirect: { to: "/auth/login", search: { reason: "session_expired" } },
		});
	});

	it("classifies server expired codes as expired regardless of status", () => {
		const coded = new ReelVaultError(400, "Bad Request", { code: "auth.session_invalid" }, "/v1/me");

		expect(resolveAuthOutcome({ error: coded }).kind).toBe("expired");
	});

	it("classifies server denied codes as denied regardless of status", () => {
		const coded = new ReelVaultError(400, "Bad Request", { code: "permission.denied" }, "/v1/me");

		expect(resolveAuthOutcome({ error: coded }).kind).toBe("denied");
	});

	it("classifies a 403 read failure as denied without a redirect", () => {
		expect(resolveAuthOutcome({ setup: setupApp, me: signedIn, error: forbidden })).toEqual({ kind: "denied" });
	});

	it("classifies transport, timeout and 5xx failures as network", () => {
		expect(resolveAuthOutcome({ error: new Error("offline") }).kind).toBe("network");
		expect(resolveAuthOutcome({ error: new NetworkError("offline", "/v1/me") }).kind).toBe("network");
		expect(resolveAuthOutcome({ error: new TimeoutError("/v1/me", 10_000) }).kind).toBe("network");
		expect(resolveAuthOutcome({ error: new GuardTimeoutError("auth guard setup", 10_000) }).kind).toBe("network");
		expect(resolveAuthOutcome({ error: unavailable }).kind).toBe("network");
	});

	it("lets a read failure win over identity fetched before it", () => {
		expect(resolveAuthOutcome({ setup: setupApp, me: signedIn, error: unauthorized }).kind).toBe("expired");
		expect(resolveAuthOutcome({ setup: setupApp, me: signedIn, error: new Error("offline") }).kind).toBe("network");
	});

	it("sends a signed-out visitor to plain login", () => {
		expect(resolveAuthOutcome({ setup: setupApp, me: signedOut })).toEqual({ kind: "login", redirect: { to: "/auth/login" } });
	});

	it("sends a profile-less user to profile selection only when a profile is required", () => {
		expect(resolveAuthOutcome({ setup: setupApp, me: withoutProfile, requireProfile: true })).toEqual({
			kind: "profiles",
			redirect: { to: "/auth/profiles" },
		});
		expect(resolveAuthOutcome({ setup: setupApp, me: withoutProfile, requireProfile: false })).toEqual({ kind: "ok" });
		expect(resolveAuthOutcome({ setup: setupApp, me: withoutProfile })).toEqual({ kind: "ok" });
	});

	it("denies admin without the server-granted permission, redirecting to the dashboard", () => {
		expect(
			resolveAuthOutcome({ setup: setupApp, me: signedIn, permissions: ["playback.play"], requireProfile: true, requireAdmin: true }),
		).toEqual({
			kind: "denied",
			redirect: { to: "/dashboard" },
		});
	});

	it("allows admin from the permission list alone (no role string is consulted)", () => {
		expect(
			resolveAuthOutcome({ setup: setupApp, me: signedIn, permissions: ["admin.access"], requireProfile: true, requireAdmin: true }),
		).toEqual({ kind: "ok" });
	});

	it("does not deny admin on an unloaded permission list", () => {
		expect(resolveAuthOutcome({ setup: setupApp, me: signedIn, requireProfile: true, requireAdmin: true })).toEqual({ kind: "ok" });
		expect(resolveAuthOutcome({ setup: setupApp, me: signedIn, permissions: null, requireProfile: true, requireAdmin: true })).toEqual({
			kind: "ok",
		});
	});

	it("keeps identity and error verdicts ahead of the admin check", () => {
		expect(resolveAuthOutcome({ setup: setupApp, me: signedOut, permissions: [], requireProfile: true, requireAdmin: true }).kind).toBe(
			"login",
		);
		expect(
			resolveAuthOutcome({ setup: setupApp, me: withoutProfile, permissions: [], requireProfile: true, requireAdmin: true }).kind,
		).toBe("profiles");
		expect(resolveAuthOutcome({ setup: setupApp, me: signedIn, permissions: [], error: unauthorized, requireAdmin: true }).kind).toBe(
			"expired",
		);
		expect(resolveAuthOutcome({ setup: setupLogin, permissions: [], requireAdmin: true }).kind).toBe("login");
	});
});
