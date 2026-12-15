import type { MetadataPlaybackProgressItem, Subtitle } from "@reelvault/sdk";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { playbackMediaFileFields, playbackMetadataFields } from "../utils/fields";
import { fetchAllPages } from "../utils/query-helpers";
import { episodeKeys, mediaKeys, mePlaybackKeys, metadataKeys, subtitleKeys } from "../utils/query-keys";

/**
 * Resource reads behind the player. The page awaits only the start-blocking
 * `mediaFile` → (`metadata` + `progress`) wave; every other read is mounted by
 * the controller after the session/player shell exists.
 */

const PLAYER_SUBTITLES_PAGE_SIZE = 100;

/** The media-file core + streams the player needs to create a session and render its shell. */
export const playerMediaFileQueryOptions = (mediaFileId: string) =>
	queryOptions({
		queryKey: mediaKeys.playback(mediaFileId),
		queryFn: () =>
			reelvault.media.get(mediaFileId, {
				fields: playbackMediaFileFields,
				include: ["streams"],
			}),
		staleTime: 60_000,
	});

/** The minimal title context: the header title and the release year used by next-episode labels. */
export const playerMetadataQueryOptions = (metadataId: string) =>
	queryOptions({
		queryKey: metadataKeys.player(metadataId),
		queryFn: () => reelvault.metadata.get(metadataId, { fields: playbackMetadataFields }),
		staleTime: 30_000,
	});

/** The file's saved playback progress, used once to resume the session at the right position. */
export const playerProgressQueryOptions = (metadataId: string) =>
	queryOptions({
		queryKey: mePlaybackKeys.fileProgress(metadataId),
		queryFn: () => reelvault.me.getPlaybackProgress({ metadataId, include: ["fileProgress"] }),
		staleTime: 15_000,
	});

/** The episode row behind the current-episode header and season lookup. */
export const playerEpisodeQueryOptions = (episodeId: string) =>
	queryOptions({
		queryKey: episodeKeys.byId(episodeId),
		queryFn: () => reelvault.episodes.get(episodeId, { include: ["mediaFiles"] }),
		staleTime: 60_000,
	});

/** Intro/credits/recap markers of one file. */
export const playerMarkersQueryOptions = (mediaFileId: string) =>
	queryOptions({
		queryKey: mediaKeys.markers(mediaFileId),
		queryFn: () => reelvault.media.listMarkersForMediaFile(mediaFileId),
		staleTime: 60_000,
	});

/** Container chapters of one file. */
export const playerChaptersQueryOptions = (mediaFileId: string) =>
	queryOptions({
		queryKey: mediaKeys.chapters(mediaFileId),
		queryFn: () => reelvault.media.listChapters(mediaFileId),
		staleTime: 60_000,
	});

/** Every subtitle track of one file; subtitle content is fetched separately once a track is selected. */
export const playerSubtitlesQueryOptions = (mediaFileId: string) =>
	queryOptions({
		queryKey: subtitleKeys.byMediaFile(mediaFileId),
		queryFn: async (): Promise<Subtitle[]> => {
			const page = await fetchAllPages((pageNumber) =>
				reelvault.subtitles.list({
					mediaFileId,
					page: pageNumber,
					limit: PLAYER_SUBTITLES_PAGE_SIZE,
				}),
			);

			return page.data;
		},
		staleTime: 60_000,
	});

/** Whether a saved runtime fits the opened file; unknown durations cannot rule a record out (server compatible-progress rule, ±2s). */
function durationFits(savedDuration: number | null | undefined, openedDuration: number | null | undefined): boolean {
	const saved = savedDuration ?? 0;
	const opened = openedDuration ?? 0;

	return saved <= 0 || opened <= 0 || Math.abs(saved - opened) <= 2;
}

/**
 * The opened file's server-decided resume position, or null to start from the
 * beginning. The server's `resumePositionSeconds` already applies the
 * completion/near-end and compatible-version rules, so it is used as-is
 * (null included) — except that a value saved against a runtime differing
 * from the opened file by more than 2s is still refused, because the
 * per-file status resolves it without the opened file's duration. Only when
 * that additive field is absent does the narrow
 * fallback below re-derive it from the raw saved progress: a finished or
 * zero position never resumes, and a position saved against a runtime that
 * differs from the opened file by more than 2s is dropped instead of being
 * resumed into the wrong place. Completed rows are marked by the server when
 * the completion threshold is crossed, so the finished check needs no local
 * near-end heuristic.
 */
export function selectFileResumePositionSeconds(
	data: Pick<MetadataPlaybackProgressItem, "fileProgress"> | undefined,
	mediaFileId: string,
	mediaFileDuration?: number | null,
): number | null {
	const entry = data?.fileProgress?.[mediaFileId];

	if (!entry) return null;
	if (entry.resumePositionSeconds !== undefined) {
		if (
			typeof entry.resumePositionSeconds !== "number" ||
			!Number.isFinite(entry.resumePositionSeconds) ||
			entry.resumePositionSeconds <= 0 ||
			(entry.progress && !durationFits(entry.progress.duration, mediaFileDuration))
		) {
			return null;
		}

		return entry.resumePositionSeconds;
	}

	const progress = entry.progress;
	if (!progress || progress.completed || progress.position <= 0 || !durationFits(progress.duration, mediaFileDuration)) {
		return null;
	}

	return Math.floor(progress.position);
}

export function usePlayerMediaFile(mediaFileId: string) {
	return useQuery({ ...playerMediaFileQueryOptions(mediaFileId), enabled: Boolean(mediaFileId) });
}

export function usePlayerMetadata(metadataId: string, options?: { enabled?: boolean }) {
	return useQuery({
		...playerMetadataQueryOptions(metadataId),
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
	});
}

export function usePlayerFileProgress(metadataId: string, options?: { enabled?: boolean }) {
	return useQuery({
		...playerProgressQueryOptions(metadataId),
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
	});
}

export function usePlayerEpisode(episodeId: string | null | undefined) {
	return useQuery({
		...playerEpisodeQueryOptions(episodeId ?? ""),
		enabled: Boolean(episodeId),
	});
}

export function usePlayerMarkers(mediaFileId: string) {
	return useQuery({ ...playerMarkersQueryOptions(mediaFileId), enabled: Boolean(mediaFileId) });
}

export function usePlayerChapters(mediaFileId: string) {
	return useQuery({ ...playerChaptersQueryOptions(mediaFileId), enabled: Boolean(mediaFileId) });
}

export function usePlayerSubtitles(mediaFileId: string) {
	return useQuery({ ...playerSubtitlesQueryOptions(mediaFileId), enabled: Boolean(mediaFileId) });
}
