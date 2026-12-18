import { ReelVaultError } from "@reelvault/sdk/client";

export type ResourceErrorKind = "not-found" | "denied" | "other";

const DENIED_CODES: ReadonlySet<string> = new Set(["forbidden", "permission.denied"]);

/** Distinguishes a settled missing/forbidden resource from a transport or server error. */
export function resourceErrorKind(error: unknown): ResourceErrorKind {
	if (!(error instanceof ReelVaultError)) return "other";

	const code = error.code?.toLowerCase() ?? "";
	if (error.status === 404 || code === "not_found") return "not-found";
	if (error.status === 403 || DENIED_CODES.has(code)) return "denied";

	return "other";
}
