import { ReelVaultError } from "@reelvault/sdk/client";

/** The server's explicit "nothing left to pick" response, not a generic load failure. */
export function isNoCandidatesError(error: unknown): boolean {
	return error instanceof ReelVaultError && error.code === "discover.random.no_candidates";
}
