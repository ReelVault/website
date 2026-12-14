import { NetworkError, ReelVaultError, TimeoutError } from "@reelvault/sdk/client";

export type AuthErrorKind = "network" | "expired" | "denied" | "other";

/**
 * Server-owned codes that mean the session is over (status 401 is the
 * wire-level form). `ReelVaultError.code` carries only catalogued dotted
 * codes, so these are the SDK wire values, not normalized message keys.
 */
const EXPIRED_CODES: ReadonlySet<string> = new Set(["unauthorized", "auth.required", "auth.session_invalid", "auth.session_not_found"]);

/** Server-owned codes that mean the signed-in user may not use the resource. */
const DENIED_CODES: ReadonlySet<string> = new Set(["forbidden", "permission.denied"]);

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
