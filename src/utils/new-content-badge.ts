import type { MetadataNewContentFields } from "@reelvault/sdk";

/**
 * The server's new-content verdict, taken as-is: it already applied the
 * admin-configured window, so an explicit `null` (or an absent field) means
 * no badge — the client never recomputes one from `latestMediaCreatedAt`.
 */
export function newContentKind(metadata: Partial<MetadataNewContentFields>): "title" | "episodes" | null {
	return metadata.newContent ?? null;
}
