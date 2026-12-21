import type { Episode, EpisodeSummary, Season, SmartPlaySuggestion } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";

import type { CurrentEpisodeInfo } from "./player.types";

type PlaybackEpisode = Pick<Episode, "id" | "seasonId" | "episodeNumber" | "title"> | null | undefined;
type PlaybackSuggestion = SmartPlaySuggestion | null | undefined;

const FOUR_DIGIT_YEAR_PREFIX = /^\d{4}$/;

/**
 * Projects the server's current-episode row onto the player's display shape.
 * The season number comes from the seasons the player already loads for the
 * episodes drawer; no show-wide episode list is fetched or sorted here.
 */
export function toCurrentEpisodeInfo(
	episode: PlaybackEpisode,
	seasons: ReadonlyArray<Pick<Season, "id" | "seasonNumber">>,
): CurrentEpisodeInfo | null {
	if (!(episode?.id && episode.seasonId)) return null;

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
export function toNextEpisodeInfo(suggestion: PlaybackSuggestion): SmartPlaySuggestion | null {
	return suggestion ?? null;
}

/** Projects the server's next-episode neighbour onto the suggestion shape the player consumes. */
export function toNextEpisodeSuggestion(
	nextEpisode: EpisodeSummary | null | undefined,
	series: { seriesTitle?: string | null | undefined; year?: number | undefined } = {},
): SmartPlaySuggestion | null {
	if (!(nextEpisode?.available && nextEpisode.mediaFileId)) return null;

	return {
		type: "next_episode",
		mediaFileId: nextEpisode.mediaFileId,
		resumePositionSeconds: nextEpisode.resumePositionSeconds,
		seasonNumber: nextEpisode.seasonNumber,
		episodeNumber: nextEpisode.episodeNumber,
		...(nextEpisode.title ? { episodeTitle: nextEpisode.title } : {}),
		...(series.seriesTitle ? { seriesTitle: series.seriesTitle } : {}),
		...(series.year === undefined ? {} : { year: series.year }),
	};
}

/** Four-digit release year prefix of a wire date; undefined when the date has none. */
export function releaseYearOf(releaseDate: string | null | undefined): number | undefined {
	if (!releaseDate || releaseDate.length < 4) return undefined;

	const prefix = releaseDate.slice(0, 4);
	if (!FOUR_DIGIT_YEAR_PREFIX.test(prefix)) return undefined;

	const next = releaseDate.length > 4 ? releaseDate.charCodeAt(4) - 48 : -1;
	if (next >= 0 && next <= 9) return undefined;

	return Number(prefix);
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
	serverNextEpisode: SmartPlaySuggestion | null;
}): SmartPlaySuggestion | null {
	if (!(isCollectionMode && nextMovieItem && nextMovieMediaFileId)) return serverNextEpisode;

	return {
		type: "new",
		seasonNumber: 1,
		episodeNumber: currentMovieIndex + 2,
		episodeTitle: nextMovieItem.title ?? undefined,
		mediaFileId: `${nextMovieMediaFileId}?collection=true&collectionId=${collectionId ?? ""}`,
	};
}

/** Human label built from the display fields the server sent with the suggestion. */
export function getNextEpisodeLabel(nextEpisode: SmartPlaySuggestion | null): string | null {
	if (!nextEpisode) return null;

	const { seasonNumber, episodeNumber, episodeTitle, seriesTitle, year } = nextEpisode;
	const seasonEpisode = typeof seasonNumber === "number" && typeof episodeNumber === "number" ? `S${seasonNumber}:E${episodeNumber}` : null;

	if (episodeTitle) return seasonEpisode ? `${seasonEpisode} - ${episodeTitle}` : episodeTitle;
	if (seasonEpisode && typeof episodeNumber === "number") return m.player_episode_number_word({ number: episodeNumber });
	if (seriesTitle) return typeof year === "number" ? `${seriesTitle} (${year})` : seriesTitle;

	return null;
}

/** Series and year, shown under the episode label when the server supplied them. */
export function getNextEpisodeSubLabel(nextEpisode: SmartPlaySuggestion | null): string | null {
	if (!nextEpisode) return null;

	const { seasonNumber, episodeNumber, seriesTitle, year } = nextEpisode;
	if (typeof seasonNumber !== "number" || typeof episodeNumber !== "number" || !seriesTitle) return null;

	return typeof year === "number" ? `${seriesTitle} (${year})` : seriesTitle;
}

/** Seconds before the end at which the next-episode overlay may appear. */
export const NEXT_EPISODE_OVERLAY_WINDOW_SECONDS = 30;

/** The overlay never appears during the first seconds of playback. */
export const NEXT_EPISODE_OVERLAY_MIN_POSITION_SECONDS = 10;

/**
 * The timing half of the overlay decision, shared by the overlay itself and by
 * surfaces that only need to know whether it is about to appear (the marker
 * button shifts up for it): near the end (or at it) and past the opening seconds.
 */
export function isNextEpisodeOverlayWindowOpen(currentTime: number, duration: number): boolean {
	const remainingTime = duration > 0 ? duration - currentTime : Number.POSITIVE_INFINITY;

	return (
		(remainingTime <= NEXT_EPISODE_OVERLAY_WINDOW_SECONDS || currentTime >= duration) &&
		currentTime > NEXT_EPISODE_OVERLAY_MIN_POSITION_SECONDS
	);
}

export function isNextEpisodeOverlayVisible({
	nextEpisode,
	hasUpNext,
	canPlay,
	playerError,
	isDismissed,
	shouldShow,
}: {
	nextEpisode: SmartPlaySuggestion | null;
	/** The server's queue can supply the overlay even without a smart-play suggestion. */
	hasUpNext?: boolean;
	canPlay: boolean;
	playerError: boolean;
	isDismissed: boolean;
	shouldShow: boolean;
}): boolean {
	return (nextEpisode !== null || hasUpNext === true) && canPlay && !playerError && !isDismissed && shouldShow;
}
