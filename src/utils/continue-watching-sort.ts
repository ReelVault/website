import type { ContinueWatchingSortBy, ContinueWatchingSortOrder } from "@reelvault/sdk/common";

const SORT_STORAGE_KEY = "reelvault:web:continueWatchingSort";

export interface ContinueWatchingSort {
	sortBy: ContinueWatchingSortBy;
	sortOrder: ContinueWatchingSortOrder;
}

export const DEFAULT_CONTINUE_WATCHING_SORT: ContinueWatchingSort = { sortBy: "lastWatched", sortOrder: "desc" };

export function isContinueWatchingSortBy(value: unknown): value is ContinueWatchingSortBy {
	return value === "lastWatched" || value === "title" || value === "addedAt";
}

export function isContinueWatchingSortOrder(value: unknown): value is ContinueWatchingSortOrder {
	return value === "asc" || value === "desc";
}

/** Display preference only — the server still owns the order returned for these parameters. */
export function readContinueWatchingSort(): ContinueWatchingSort {
	const [rawBy, rawOrder] = (localStorage.getItem(SORT_STORAGE_KEY) ?? "").split(":");

	return {
		sortBy: isContinueWatchingSortBy(rawBy) ? rawBy : DEFAULT_CONTINUE_WATCHING_SORT.sortBy,
		sortOrder: isContinueWatchingSortOrder(rawOrder) ? rawOrder : DEFAULT_CONTINUE_WATCHING_SORT.sortOrder,
	};
}

export function saveContinueWatchingSort(sort: ContinueWatchingSort): void {
	localStorage.setItem(SORT_STORAGE_KEY, `${sort.sortBy}:${sort.sortOrder}`);
}

/** Drops the stored choice so the reader falls back to the default sort. */
export function resetContinueWatchingSort(): void {
	try {
		localStorage.removeItem(SORT_STORAGE_KEY);
	} catch {
		// Browser storage is best-effort (private mode / disabled storage).
	}
}
