/**
 * Optional server field: the SDK may not know it yet, so cards read it through
 * this local shape and simply render nothing while it is absent.
 */
export interface OptionalNewContentFields {
	latestMediaCreatedAt?: string | null;
	newContent?: "title" | "episodes" | null;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function hasNewContent(metadata: OptionalNewContentFields, now: number = Date.now()): boolean {
	// The server has already applied the admin-configured window.
	if (metadata.newContent === "title" || metadata.newContent === "episodes") return true;
	if (typeof metadata.latestMediaCreatedAt !== "string") return false;

	const createdAt = Date.parse(metadata.latestMediaCreatedAt);
	if (!Number.isFinite(createdAt)) return false;

	return Math.abs(now - createdAt) <= FOURTEEN_DAYS_MS;
}
