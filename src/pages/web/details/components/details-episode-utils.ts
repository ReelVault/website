import type { SeasonProgress } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";
import { copyEntityLink, copyToClipboard } from "@/utils/clipboard-utils";
import { formatDuration } from "@/utils/duration-utils";
import { preferredEpisodeMediaFile } from "@/utils/episode-play-navigation";

/** The episode fields the progress-boundary helpers read — satisfied by both full and projected episode rows. */
interface EpisodeForBoundary {
	id: string;
	mediaFiles: ReadonlyArray<{ id: string; isDefault?: boolean | null }>;
	preferredMediaFileId?: string | null;
}
interface PlaybackForBoundary {
	episodes?: Record<string, { status?: string; progress?: { position?: number; duration?: number } | null }>;
	fileProgress?: Record<string, { status?: string; progress?: { position?: number; duration?: number } | null } | undefined>;
}

export interface SeasonWatchedProgress {
	watched: number;
	total: number;
	complete: boolean;
	inProgress: boolean;
}

/**
 * Season progress comes only from server state: each episode's media file ids
 * are checked against `playback.fileProgress`. An episode with any watched file
 * counts as watched, so alternate versions cannot hide completed episodes.
 */
export function seasonWatchedProgress(episodes: readonly EpisodeForBoundary[], playback?: PlaybackForBoundary): SeasonWatchedProgress {
	let watched = 0;
	let inProgress = 0;
	for (const episode of episodes) {
		const states = episode.mediaFiles.map((file) => playback?.fileProgress?.[file.id]);
		if (states.some((state) => state?.status === "watched")) {
			watched++;

			continue;
		}
		if (states.some((state) => state?.status === "in_progress" || (state?.progress?.position ?? 0) > 0)) inProgress++;
	}

	return {
		watched,
		total: episodes.length,
		complete: episodes.length > 0 && watched === episodes.length,
		inProgress: inProgress > 0,
	};
}

/**
 * Server season progress (`GET /seasons?include=progress`) in the watched-status
 * shape. The counts are the profile's completed/total episodes for the season;
 * the server does not report an in-progress episode, so `inProgress` stays false.
 * Absent progress (not requested / older server) is the empty previous rendering.
 */
export function seasonWatchedProgressFromServer(progress: SeasonProgress | undefined): SeasonWatchedProgress {
	if (!progress) return { watched: 0, total: 0, complete: false, inProgress: false };

	return {
		watched: progress.watchedCount,
		total: progress.totalCount,
		complete: progress.totalCount > 0 && progress.watchedCount === progress.totalCount,
		inProgress: false,
	};
}

/** The preferred file of an episode is the one the episode card plays and the bulk actions act on. */
export function getDefaultEpisodeFileId(episode: EpisodeForBoundary): string | undefined {
	return preferredEpisodeMediaFile(episode.mediaFiles, episode.preferredMediaFileId)?.id;
}

/**
 * Index of the last watched / in-progress episode of the selected season.
 * Progress is server state; the season list itself is already scoped to one season.
 */
export function lastWatchedEpisodeIndex(episodes: readonly EpisodeForBoundary[], playback?: PlaybackForBoundary): number {
	let lastIndex = -1;
	episodes.forEach((episode, index) => {
		const state = playback?.episodes?.[episode.id];
		if (state?.status === "watched" || state?.status === "in_progress" || (state?.progress?.position ?? 0) > 0) {
			lastIndex = index;
		}
	});

	return lastIndex;
}

export function getProgressPercent(position?: number, duration?: number): number {
	return duration ? Math.round(((position ?? 0) / duration) * 100) : 0;
}

export function getVersionTitle(file: { edition?: string | null; qualityTag?: string | null; fileName?: string }, index?: number): string {
	if (file.edition?.trim()) return file.edition.trim();

	if (file.qualityTag?.trim()) return m.web_episode_version_version({ qualityTag: file.qualityTag.trim() });

	if (index !== undefined) return m.web_episode_release_number({ number: index + 1 });

	return file.fileName ?? m.player_version_word();
}

export function getVersionSubtitle(file: {
	qualityTag?: string | null;
	source?: string | null;
	duration?: number | null;
	formatName?: string | null;
}): string {
	return [file.qualityTag, file.source, file.formatName, file.duration ? formatDuration(file.duration) : null].filter(Boolean).join(" • ");
}

export const handleCopyEpisodeLink = async (mediaFileId?: string) => {
	if (mediaFileId) {
		await copyEntityLink(`/player/${mediaFileId}`, m.web_episode_link_word());

		return;
	}

	await copyToClipboard(window.location.href, m.web_episode_link_word());
};

export const handleCopyId = async (id: string) => {
	await copyToClipboard(id, m.web_copy_episode_id());
};

export type EpisodeVersionFile = Parameters<typeof getVersionTitle>[0] &
	Parameters<typeof getVersionSubtitle>[0] & { id: string; isDefault?: boolean };
