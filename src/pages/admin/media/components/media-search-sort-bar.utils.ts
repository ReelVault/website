import type { AdminMediaFileSortBy } from "@/client/hooks/use-admin-media";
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
