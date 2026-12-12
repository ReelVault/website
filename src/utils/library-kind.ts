import type { LibraryType, MetadataType } from "@reelvault/sdk";

/** Page of one library of each kind. Local videos are catalogued as movies but browsed under their own section. */
export const LIBRARY_DETAIL_ROUTES = {
	movies: "/movies/$id",
	tv_shows: "/series/$id",
	local_videos: "/local-videos/$id",
} as const satisfies Record<LibraryType, string>;

/** Base path of each kind's section, used to tell which library is open. */
export const LIBRARY_SECTION_PATHS = {
	movies: "/movies",
	tv_shows: "/series",
	local_videos: "/local-videos",
} as const satisfies Record<LibraryType, string>;

/** Metadata type of the titles a library of this kind holds. */
export const LIBRARY_METADATA_TYPES = {
	movies: "movie",
	tv_shows: "tv_show",
	local_videos: "movie",
} as const satisfies Record<LibraryType, MetadataType>;
