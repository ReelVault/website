import { NetworkError, ReelVaultError, TimeoutError } from "@reelvault/sdk/client";

export type AuthErrorKind = "network" | "expired" | "denied" | "other";

/** Server-owned codes that mean the session is over (status 401 is the wire-level form). */
const EXPIRED_CODES: ReadonlySet<string> = new Set(["unauthorized", "auth_required", "auth_session_expired", "session_expired"]);

/** Server-owned codes that mean the signed-in user may not use the resource. */
const DENIED_CODES: ReadonlySet<string> = new Set(["forbidden", "auth_not_allowed", "permission_denied"]);

/**
 * Classifies a bootstrap/auth failure from the server status and error code.
 * Transport failures, timeouts and 5xx responses all mean "server unreachable":
 * they must never be mistaken for a signed-out visitor and shown a login form.
 * `other` is kept for the route error boundary, which must not relabel an
 * unrelated render error as an offline state.
 */
export function authErrorKind(error: unknown): AuthErrorKind {
	if (error instanceof ReelVaultError) {
		const code = error.code?.toLowerCase() ?? "";

		if (error.status === 401 || EXPIRED_CODES.has(code)) return "expired";
		if (error.status === 403 || DENIED_CODES.has(code)) return "denied";
		if (error.retryable || error.status === 0) return "network";

		return "other";
	}

	if (error instanceof NetworkError || error instanceof TimeoutError) return "network";

	return "other";
}

/** In the auth guard every failure other than the two settled answers is "server unreachable". */
export function guardFailureKind(error: unknown): Exclude<AuthErrorKind, "other"> {
	const kind = authErrorKind(error);

	return kind === "expired" || kind === "denied" ? kind : "network";
}
