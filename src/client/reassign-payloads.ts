import type { ReassignMediaFile } from "@reelvault/sdk";

/**
 * The provider tab reassigns a file to an external title; season and episode
 * numbers only exist on TV shows. Blank inputs fall back to 1, as they did in
 * the dialog before the flow moved to its own page.
 */
export function buildProviderReassignBody(
	mediaType: "movie" | "tv_show",
	providerId: string,
	externalId: string,
	seasonNumber: string,
	episodeNumber: string,
): ReassignMediaFile {
	return {
		providerId,
		externalId,
		...(mediaType === "tv_show" ? { seasonNumber: Number(seasonNumber || 1), episodeNumber: Number(episodeNumber || 1) } : {}),
	};
}

/** The library tab reassigns a file to a local title and, for TV, one of its episodes. */
export function buildLibraryReassignBody(
	mediaType: "movie" | "tv_show",
	targetMetadataId: string,
	episodeId: string | null,
): ReassignMediaFile {
	return {
		targetMetadataId,
		...(mediaType === "tv_show" && episodeId ? { episodeId } : {}),
	};
}
