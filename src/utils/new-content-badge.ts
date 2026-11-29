/**
 * Optional server field: the SDK may not know it yet, so cards read it through
 * this local shape and simply render nothing while it is absent.
 */
export interface OptionalNewContentFields {
	type?: string | undefined;
	latestMediaCreatedAt?: string | null;
	newContent?: "title" | "episodes" | null;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

/** What the server says changed, with a 14-day fallback for older servers. */
export function newContentKind(metadata: OptionalNewContentFields, now: number = Date.now()): "title" | "episodes" | null {
	// The server has already applied the admin-configured window.
	if (metadata.newContent === "title" || metadata.newContent === "episodes") return metadata.newContent;
	if (typeof metadata.latestMediaCreatedAt !== "string") return null;

	const createdAt = Date.parse(metadata.latestMediaCreatedAt);
	if (!Number.isFinite(createdAt)) return null;
	if (Math.abs(now - createdAt) > FOURTEEN_DAYS_MS) return null;

	return metadata.type === "tv_show" ? "episodes" : "title";
}

export function hasNewContent(metadata: OptionalNewContentFields, now: number = Date.now()): boolean {
	return newContentKind(metadata, now) !== null;
}
