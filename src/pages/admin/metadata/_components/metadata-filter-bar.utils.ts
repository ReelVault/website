import { ADMIN_METADATA_SORTS, type AdminMetadataSort, type AdminMetadataTypeFilter } from "@/client/hooks/use-admin-metadata";
import { hasOwn } from "@/utils/compat";

export type MediaFilter = "all" | "low_confidence" | "with_media" | "without_media" | "missing_translation";

export function isAdminMetadataSort(value: unknown): value is AdminMetadataSort {
	return typeof value === "string" && hasOwn(ADMIN_METADATA_SORTS, value);
}

export function isAdminMetadataType(value: unknown): value is AdminMetadataTypeFilter {
	return value === "movie" || value === "tv_show";
}
