/** Seven days, expressed in milliseconds for the server's `addedFrom` timestamp filter. */
export const NEW_IN_7_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The lower bound sent to the server. A fresh bound is captured when a library view mounts
 * or the bell menu opens, so the same request keeps one stable query key while it is visible.
 */
export function addedFromLast7Days(now: number = Date.now()): string {
	return new Date(now - NEW_IN_7_DAYS_MS).toISOString();
}
