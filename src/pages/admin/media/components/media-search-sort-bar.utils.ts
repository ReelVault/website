import type { AdminMediaFileSortBy } from "@/client/hooks/use-admin-media";
import { emptyToUndefined } from "@/client/utils/query-helpers";
import { m } from "@/paraglide/messages";

export type SortOrder = "asc" | "desc";

export type SortOptionValue = `${AdminMediaFileSortBy}:${SortOrder}`;

export const SORT_OPTIONS: ReadonlyArray<{ value: SortOptionValue; label: string }> = [
	{ value: "updatedAt:desc", label: m.admin_media_sort_recently_updated() },
	{ value: "createdAt:desc", label: m.admin_media_sort_recently_added() },
	{ value: "fileName:asc", label: m.admin_media_sort_name_az() },
	{ value: "size:desc", label: m.admin_media_largest_files() },
	{ value: "size:asc", label: m.admin_media_sort_smallest() },
];

export function isSortOptionValue(value: string): value is SortOptionValue {
	return SORT_OPTIONS.some((option) => option.value === value);
}

/**
 * Resolves the validated "sortBy:sortOrder" pair through the option list
 * instead of asserting the split result. Shared by the page and the route
 * loader so both build the same query.
 */
export function resolveSort(sortOption: SortOptionValue): { sortBy: AdminMediaFileSortBy; sortOrder: SortOrder } {
	const matchedOption = SORT_OPTIONS.find((option) => option.value === sortOption);
	const matched = matchedOption?.value ?? "updatedAt:desc";
	let sortBy: AdminMediaFileSortBy = "updatedAt";
	if (matched.startsWith("createdAt")) sortBy = "createdAt";
	else if (matched.startsWith("fileName")) sortBy = "fileName";
	else if (matched.startsWith("size")) sortBy = "size";

	return { sortBy, sortOrder: matched.endsWith(":asc") ? "asc" : "desc" };
}

/** The media list the URL search opens with (the page's debounced text starts at `q`). */
export interface AdminMediaSearch {
	q?: string;
	sort?: string;
	page?: number;
	libraryId?: string;
}

/**
 * Maps the validated URL search to the page's first query params, so the route
 * loader prefetches the entry the page will read instead of the defaults.
 */
export function adminMediaFilesParamsFromSearch(search: AdminMediaSearch): {
	page: number;
	limit: number;
	fileName: string | undefined;
	libraryId: string | undefined;
	sortBy: AdminMediaFileSortBy;
	sortOrder: SortOrder;
	sortOption: SortOptionValue;
} {
	const sortOption: SortOptionValue = typeof search.sort === "string" && isSortOptionValue(search.sort) ? search.sort : "updatedAt:desc";

	return {
		page: search.page ?? 1,
		limit: 20,
		fileName: emptyToUndefined(search.q),
		libraryId: search.libraryId,
		...resolveSort(sortOption),
		sortOption,
	};
}
