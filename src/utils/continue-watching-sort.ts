import type { ContinueWatchingSortBy, ContinueWatchingSortOrder } from "@reelvault/sdk/common";
import { createStoredPreference } from "./storage-preferences";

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
export const continueWatchingSortPreference = createStoredPreference<ContinueWatchingSort>({
	key: "reelvault:web:continueWatchingSort",
	parse: (raw) => {
		const [rawBy, rawOrder] = (raw ?? "").split(":");

		return {
			sortBy: isContinueWatchingSortBy(rawBy) ? rawBy : DEFAULT_CONTINUE_WATCHING_SORT.sortBy,
			sortOrder: isContinueWatchingSortOrder(rawOrder) ? rawOrder : DEFAULT_CONTINUE_WATCHING_SORT.sortOrder,
		};
	},
	serialize: (sort) => `${sort.sortBy}:${sort.sortOrder}`,
	defaultValue: DEFAULT_CONTINUE_WATCHING_SORT,
});

export function readContinueWatchingSort(): ContinueWatchingSort {
	return continueWatchingSortPreference.get();
}

export function saveContinueWatchingSort(sort: ContinueWatchingSort): void {
	continueWatchingSortPreference.set(sort);
}

/** Drops the stored choice so the reader falls back to the default sort. */
export function resetContinueWatchingSort(): void {
	continueWatchingSortPreference.reset();
}
