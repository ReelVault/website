import { NetworkError, ReelVaultError, TimeoutError } from "@reelvault/sdk/client";
import { ERROR_CODES } from "@reelvault/sdk/common/errors.constants";

import { TimeoutError as GuardTimeoutError } from "@/lib/with-timeout";

export type AuthErrorKind = "network" | "expired" | "denied" | "other";

/**
 * Server-owned codes that mean the session is over (status 401 is the
 * wire-level form). `ReelVaultError.code` carries only catalogued codes,
 * so these are the SDK catalog values, not normalized message keys.
 */
const EXPIRED_CODES: ReadonlySet<string> = new Set([
	ERROR_CODES.unauthorized,
	ERROR_CODES.authRequired,
	ERROR_CODES.authSessionInvalid,
	ERROR_CODES.authSessionNotFound,
]);

/** Server-owned codes that mean the signed-in user may not use the resource. */
const DENIED_CODES: ReadonlySet<string> = new Set([ERROR_CODES.forbidden, ERROR_CODES.permissionDenied]);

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

	if (error instanceof NetworkError || error instanceof TimeoutError || error instanceof GuardTimeoutError) return "network";

	return "other";
}
