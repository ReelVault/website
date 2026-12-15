/** Server facts handed off to the player when an episode row is selected. */
export interface EpisodePlayTarget {
	mediaFileId: string | null;
	available: boolean;
	resumePositionSeconds: number | null;
}

/** Only a row the server marked playable can start playback. */
export function playableMediaFileId(target: EpisodePlayTarget): string | null {
	return target.available && target.mediaFileId ? target.mediaFileId : null;
}

/**
 * The file of an episode the server prefers among its versions. When the
 * server resolved one (`preferredMediaFileId` present, possibly null) that
 * decision is final — an id outside the loaded files is not replaced by a
 * local guess. Only when the field is absent (older server / projection
 * without it) does the legacy default-then-first fallback apply.
 */
export function preferredEpisodeMediaFile<T extends { id: string; isDefault?: boolean | null }>(
	mediaFiles: readonly T[],
	preferredMediaFileId?: string | null,
): T | undefined {
	if (preferredMediaFileId !== undefined) return mediaFiles.find((file) => file.id === preferredMediaFileId);

	return mediaFiles.find((file) => file.isDefault) ?? mediaFiles[0];
}

/**
 * The resume point comes from the server's episode row. It travels in the
 * player URL so the new player instance can seek there on first canplay; the
 * client never invents or clamps a position.
 */
export function resumePlaySearch(resumePositionSeconds: number | null | undefined): { resume?: number } {
	if (typeof resumePositionSeconds !== "number" || !Number.isFinite(resumePositionSeconds) || resumePositionSeconds <= 0) return {};

	return { resume: resumePositionSeconds };
}

/** S/E plus the server title, used for the queue and neighbor labels. */
export function formatEpisodeLabel(episode: { seasonNumber: number; episodeNumber: number; title?: string | null }): string {
	const code = `S${episode.seasonNumber}:E${episode.episodeNumber}`;

	return episode.title ? `${code} - ${episode.title}` : code;
}
