import { useQuery } from "@tanstack/react-query";
import { episodeNavigationApi } from "../episode-navigation-api";
import { episodeKeys } from "../utils/query-keys";

/** Server-ordered upcoming episodes; the browser passes the limit and renders the rows as received. */
export function useUpNext(metadataId: string, limit: number, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: episodeKeys.upNext(metadataId, limit),
		queryFn: () => episodeNavigationApi.upNext(metadataId, limit),
		staleTime: 30_000,
		enabled: (options?.enabled ?? true) && metadataId.trim().length > 0,
	});
}

export function useEpisodeNeighbors(metadataId: string, episodeId: string | null | undefined, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: episodeKeys.neighbors(metadataId, episodeId ?? ""),
		queryFn: () => episodeNavigationApi.neighbors(metadataId, episodeId ?? ""),
		staleTime: 30_000,
		enabled: (options?.enabled ?? true) && metadataId.trim().length > 0 && Boolean(episodeId),
	});
}

export function useSeriesProgress(metadataId: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: episodeKeys.seriesProgress(metadataId),
		queryFn: () => episodeNavigationApi.progress(metadataId),
		staleTime: 30_000,
		enabled: (options?.enabled ?? true) && metadataId.trim().length > 0,
	});
}
