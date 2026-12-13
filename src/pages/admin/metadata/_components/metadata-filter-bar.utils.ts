import {
	ADMIN_METADATA_SORTS,
	type AdminMetadataBrowseFilters,
	type AdminMetadataSort,
	type AdminMetadataTypeFilter,
} from "@/client/hooks/use-admin-metadata";
import { hasOwn } from "@/utils/compat";

export type MediaFilter = "all" | "low_confidence" | "with_media" | "without_media" | "missing_translation";

export function isAdminMetadataSort(value: unknown): value is AdminMetadataSort {
	return typeof value === "string" && hasOwn(ADMIN_METADATA_SORTS, value);
}

export function isAdminMetadataType(value: unknown): value is AdminMetadataTypeFilter {
	return value === "movie" || value === "tv_show";
}

function resolveMediaFilter(value: string | undefined): MediaFilter {
	return value === "with_media" || value === "without_media" || value === "low_confidence" || value === "missing_translation"
		? value
		: "all";
}

function resolveHasMediaFiles(mediaFilter: MediaFilter): boolean | undefined {
	if (mediaFilter === "with_media") return true;
	if (mediaFilter === "without_media") return false;

	return undefined;
}

/** The validated URL search of the admin metadata list (see the route's validateSearch). */
export interface AdminMetadataSearch {
	q?: string;
	page?: number;
	filter?: string;
	type?: string;
	sort?: string;
	yearFrom?: number;
	yearTo?: number;
	minMatchScore?: number;
	startsWith?: string;
	status?: string;
}

/**
 * Maps the validated URL search to everything the page derives from it on its
 * first render, so the route loader prefetches the entry the page will read
 * instead of the unfiltered default. Shared by the page and the loader.
 */
export function adminMetadataParamsFromSearch(search: AdminMetadataSearch) {
	const mediaFilter = resolveMediaFilter(search.filter);
	const browse: AdminMetadataBrowseFilters = {
		yearFrom: search.yearFrom,
		yearTo: search.yearTo,
		minMatchScore: search.minMatchScore,
		startsWith: search.startsWith,
		status: search.status,
	};

	return {
		page: search.page ?? 1,
		searchText: search.q ?? "",
		mediaFilter,
		typeFilter: isAdminMetadataType(search.type) ? search.type : undefined,
		sort: isAdminMetadataSort(search.sort) ? search.sort : ("recent" as AdminMetadataSort),
		browse,
		hasMediaFiles: resolveHasMediaFiles(mediaFilter),
		isLowConfidence: mediaFilter === "low_confidence",
		isMissingTranslation: mediaFilter === "missing_translation",
	};
}
