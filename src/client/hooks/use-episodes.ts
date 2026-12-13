import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { reelvault } from "../client";
import { episodeDetailsFields, episodeFields, episodeIndexFields } from "../utils/fields";
import { episodeKeys, metadataKeys } from "../utils/query-keys";
import { useBulkRefresh } from "./use-bulk-refresh";
import { useEntityRefreshMutation } from "./use-entity-refresh";

export interface UseEpisodesOptions {
	page?: number;
	limit?: number;
}

export function useEpisodes(seasonId: string | null, options?: UseEpisodesOptions) {
	const page = options?.page;
	const limit = options?.limit;

	return useQuery({
		queryKey: episodeKeys.bySeason(seasonId, options),
		queryFn: async () => {
			if (!seasonId) return { data: [], total: 0, page: 1, limit: limit ?? 0, totalPages: 0 };

			const res = await reelvault.episodes.getAll({
				seasonId,
				fields: episodeFields,
				...(page !== undefined && { page }),
				...(limit !== undefined && { limit }),
			});

			return res;
		},
		enabled: seasonId !== null,
		placeholderData: keepPreviousData,
		staleTime: 1000 * 60 * 60 * 24,
	});
}

/**
 * Slim whole-series episode index (identity, season link, label, file ids) for per-season
 * progress counts and pickers that need every episode's season without shipping full rows.
 */
export function useEpisodesIndex(metadataId: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: episodeKeys.byMetadata(metadataId, 500),
		queryFn: async () =>
			await reelvault.episodes.getAll({
				metadataId,
				fields: episodeIndexFields,
				limit: 500,
			}),
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
		staleTime: 1000 * 60 * 60,
	});
}

/** One season's episodes at the details projection (version-label file fields included). */
export function useSeasonEpisodes(seasonId: string | null) {
	return useQuery({
		queryKey: episodeKeys.detailsBySeason(seasonId),
		queryFn: async () => {
			if (!seasonId) return { data: [], total: 0, page: 1, limit: 0, totalPages: 0 };

			return await reelvault.episodes.getAll({ seasonId, fields: episodeDetailsFields });
		},
		enabled: seasonId !== null,
		placeholderData: keepPreviousData,
		staleTime: 1000 * 60 * 60 * 24,
	});
}

// metadataId narrows the metadata-side invalidation to this title's own
// queries — without it every cached library grid/rail would refetch.
export function useRefreshEpisode(metadataId?: string) {
	return useEntityRefreshMutation({
		mutationFn: (episodeId: string) => reelvault.episodes.refresh(episodeId),
		invalidationKeys: metadataId ? [episodeKeys.all, metadataKeys.byId(metadataId), metadataKeys.details(metadataId)] : [episodeKeys.all],
		successMessage: m.toast_episode_metadata_refreshed(),
		errorMessage: m.toast_episode_metadata_refresh_failed(),
	});
}

/** Refreshes episodes of any series, in requests of up to 50 ids. */
export function useBulkRefreshEpisodes() {
	return useBulkRefresh({
		send: (episodeIds) => reelvault.episodes.bulkRefresh(episodeIds),
		invalidationKeys: [episodeKeys.all],
		successMessage: (count) => m.admin_bulk_episodes_refreshed({ count }),
	});
}

export function useRefreshEpisodeImage(metadataId?: string) {
	return useEntityRefreshMutation({
		mutationFn: (episodeId: string) => reelvault.episodes.refreshImage(episodeId),
		invalidationKeys: metadataId ? [episodeKeys.all, metadataKeys.byId(metadataId), metadataKeys.details(metadataId)] : [episodeKeys.all],
		successMessage: m.hooks_episode_thumbnail_forced(),
		errorMessage: m.toast_episode_thumbnail_failed(),
	});
}
