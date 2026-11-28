import type { PlaybackViewResponse, Season } from "@reelvault/sdk";
import { m } from "@/paraglide/messages";
import type { CurrentEpisodeInfo, NextEpisodeInfo } from "./player.types";

type PlaybackEpisode = PlaybackViewResponse["episode"] | undefined;
type PlaybackSuggestion = PlaybackViewResponse["nextEpisode"] | undefined;

/**
 * Projects the server's current-episode row onto the player's display shape.
 * The season number comes from the seasons the player already loads for the
 * episodes drawer; no show-wide episode list is fetched or sorted here.
 */
export function toCurrentEpisodeInfo(
	episode: PlaybackEpisode,
	seasons: ReadonlyArray<Pick<Season, "id" | "seasonNumber">>,
): CurrentEpisodeInfo | null {
	if (!(episode?.id && episode.seasonId) || episode.episodeNumber === undefined) return null;

	const seasonNumber = seasons.find((season) => season.id === episode.seasonId)?.seasonNumber;
	if (seasonNumber === undefined) return null;

	return {
		episodeId: episode.id,
		seasonNumber,
		episodeNumber: episode.episodeNumber,
		title: episode.title ?? null,
	};
}

/** The next target is entirely server-owned — no local derivation or copy. */
export function toNextEpisodeInfo(suggestion: PlaybackSuggestion): NextEpisodeInfo | null {
	return suggestion ?? null;
}

/**
 * Collection playback has no server view for the next item — the collection
 * context lives in the URL, so its next item stays an explicit navigation.
 */
export function resolveNextEpisode({
	isCollectionMode,
	nextMovieItem,
	nextMovieMediaFileId,
	currentMovieIndex,
	collectionId,
	serverNextEpisode,
}: {
	isCollectionMode: boolean;
	nextMovieItem: { title: string | null } | null | undefined;
	nextMovieMediaFileId: string | undefined;
	currentMovieIndex: number;
	collectionId: string | undefined;
	serverNextEpisode: NextEpisodeInfo | null;
}): NextEpisodeInfo | null {
	if (!(isCollectionMode && nextMovieItem && nextMovieMediaFileId)) return serverNextEpisode;

	return {
		type: "new",
		seasonNumber: 1,
		episodeNumber: currentMovieIndex + 2,
		title: nextMovieItem.title,
		mediaFileId: `${nextMovieMediaFileId}?collection=true&collectionId=${collectionId ?? ""}`,
	};
}

/** Human label for the next target when the server supplied display metadata. */
export function getNextEpisodeLabel(nextEpisode: NextEpisodeInfo | null): string | null {
	if (!nextEpisode) return null;

	const { seasonNumber, episodeNumber, title } = nextEpisode;
	const seasonEpisode = typeof seasonNumber === "number" && typeof episodeNumber === "number" ? `S${seasonNumber}:E${episodeNumber}` : null;

	if (title) return seasonEpisode ? `${seasonEpisode} - ${title}` : title;
	if (seasonEpisode && typeof episodeNumber === "number") return m.player_episode_number_word({ number: episodeNumber });

	return null;
}

export function isNextEpisodeOverlayVisible({
	nextEpisode,
	canPlay,
	playerError,
	isDismissed,
	shouldShow,
}: {
	nextEpisode: NextEpisodeInfo | null;
	canPlay: boolean;
	playerError: boolean;
	isDismissed: boolean;
	shouldShow: boolean;
}): boolean {
	return nextEpisode !== null && canPlay && !playerError && !isDismissed && shouldShow;
}
