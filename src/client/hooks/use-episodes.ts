import type { Page } from "@reelvault/sdk";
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

/** Server pagination max for one episodes request; whole-list reads page at this size. */
const EPISODES_PAGE_SIZE = 500;

/** The server page envelope; `total` is `null` only in cursor mode, which these offset reads never use. */
type EpisodePage<T> = Page<T>;

/**
 * Reads every page of an episodes listing and merges them into the single-page
 * shape callers already consume (`data` of all pages, `total` of the first).
 * Remaining pages are fetched in parallel once the first response reports
 * `totalPages` (the admin missing-translation sweep uses the same pattern), so
 * a season/series is never silently truncated by a default page or client cap.
 */
async function fetchAllEpisodePages<T>(
	fetchPage: (page: number, limit: number) => Promise<EpisodePage<T>>,
	pageSize: number = EPISODES_PAGE_SIZE,
): Promise<EpisodePage<T>> {
	const first = await fetchPage(1, pageSize);
	if (first.totalPages <= 1) return first;

	const totalPages = first.totalPages;

	const rest = await Promise.all(Array.from({ length: totalPages - 1 }, (_, index) => fetchPage(index + 2, pageSize)));
	const data = [first.data, ...rest.map((page) => page.data)].flat();

	return { ...first, data, page: 1, limit: data.length, totalPages: data.length > 0 ? 1 : 0 };
}

export function useEpisodes(seasonId: string | null, options?: UseEpisodesOptions) {
	const page = options?.page;
	const limit = options?.limit;

	return useQuery({
		queryKey: episodeKeys.bySeason(seasonId, options),
		queryFn: async () => {
			if (!seasonId) return { data: [], total: 0, page: 1, limit: limit ?? 0, totalPages: 0, hasMore: false };

			// An explicit page is a paged read; without one the caller wants the
			// whole season (episodes drawer, reassign picker), so read to the end
			// instead of whichever single page the server defaults to.
			if (page !== undefined) {
				return await reelvault.episodes.list({
					seasonId,
					fields: episodeFields,
					include: ["mediaFiles"],
					page,
					...(limit !== undefined && { limit }),
				});
			}

			return await fetchAllEpisodePages(
				(requestPage, requestLimit) =>
					reelvault.episodes.list({
						seasonId,
						fields: episodeFields,
						include: ["mediaFiles"],
						page: requestPage,
						limit: requestLimit,
					}),
				limit ?? EPISODES_PAGE_SIZE,
			);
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
		// The 500 in the key is the page size the read-to-end pages at, kept so
		// the cache identity does not change with this read.
		queryKey: episodeKeys.byMetadata(metadataId, EPISODES_PAGE_SIZE),
		queryFn: async () =>
			await fetchAllEpisodePages((page, limit) =>
				reelvault.episodes.list({ metadataId, fields: episodeIndexFields, include: ["mediaFiles"], page, limit }),
			),
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
		staleTime: 1000 * 60 * 60,
	});
}

/** One season's episodes at the details projection (version-label file fields included), read to the end. */
export function useSeasonEpisodes(seasonId: string | null) {
	return useQuery({
		queryKey: episodeKeys.detailsBySeason(seasonId),
		queryFn: async () => {
			if (!seasonId) return { data: [], total: 0, page: 1, limit: 0, totalPages: 0, hasMore: false };

			return await fetchAllEpisodePages((page, limit) =>
				reelvault.episodes.list({ seasonId, fields: episodeDetailsFields, include: ["mediaFiles"], page, limit }),
			);
		},
		enabled: seasonId !== null,
		placeholderData: keepPreviousData,
		staleTime: 1000 * 60 * 60 * 24,
	});
}

// metadataId narrows the metadata-side invalidation to this title's own
// queries — without it every cached library grid/rail would refetch. The
// episode side stays domain-wide on purpose: the hook is not handed the
// episode's season, so the by-season/details episode lists cannot be keyed
// narrower without the refresh response's seasonId.
export function useRefreshEpisode(metadataId?: string) {
	return useEntityRefreshMutation({
		mutationFn: (episodeId: string) => reelvault.episodes.refresh(episodeId),
		invalidationKeys: metadataId ? [episodeKeys.all, metadataKeys.byId(metadataId), metadataKeys.details(metadataId)] : [episodeKeys.all],
		successMessage: m.toast_episode_metadata_refreshed(),
		errorMessage: m.toast_episode_metadata_refresh_failed(),
	});
}

/** Refreshes episodes of any series, in requests of up to 50 ids. A bulk refresh touches many seasons by definition, so the domain-wide episode invalidation is the correct scope. */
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
