import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { mediaFileListFields, mediaFileTechnicalFields } from "../utils/fields";
import { fetchAllPages } from "../utils/query-helpers";
import { mediaKeys, mePlaybackKeys, metadataKeys, seasonKeys } from "../utils/query-keys";

export function useMediaFilesByMetadata(metadataId: string | null | undefined, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: mediaKeys.byMetadata(metadataId),
		queryFn: async () => {
			if (!metadataId) return [];

			const res = await fetchAllPages((page) =>
				reelvault.media.list({
					metadataId,
					limit: 100,
					page,
					fields: mediaFileListFields,
				}),
			);

			return res.data;
		},
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
		staleTime: 1000 * 60 * 10,
	});
}

/** One file's probed stream fields for the details info-tab specs — fetched for the default file only, never for every file of a series. */
export function useMediaFileTechnical(mediaFileId: string | null | undefined, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: mediaKeys.technical(mediaFileId),
		queryFn: async () => {
			if (!mediaFileId) return null;

			return await reelvault.media.get(mediaFileId, { fields: mediaFileTechnicalFields });
		},
		enabled: (options?.enabled ?? true) && Boolean(mediaFileId),
		staleTime: 1000 * 60 * 10,
	});
}

export function useMediaFilesByEpisode(episodeId: string | null | undefined, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: mediaKeys.byEpisode(episodeId),
		queryFn: async () => {
			if (!episodeId) return [];

			const res = await fetchAllPages((page) =>
				reelvault.media.list({
					episodeId,
					limit: 100,
					page,
					fields: mediaFileListFields,
				}),
			);

			return res.data;
		},
		enabled: (options?.enabled ?? true) && Boolean(episodeId),
		staleTime: 1000 * 60 * 10,
	});
}

/** Refreshes the technical metadata of a media file after its source changes. */
export function useRefreshMediaFile(metadataId?: string) {
	const queryClient = useQueryClient();
	const mutation = useMutation({
		mutationFn: (mediaFileId: string) => reelvault.media.refresh(mediaFileId),
		onSuccess: async () => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
				...(metadataId ? [queryClient.invalidateQueries({ queryKey: metadataKeys.details(metadataId) })] : []),
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.progressAll() }),
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.continueWatching() }),
				// A refreshed duration can flip completion, which the season counts read.
				queryClient.invalidateQueries({ queryKey: seasonKeys.progressAll() }),
			]);
			toast.success(m.toast_file_info_refreshed());
		},
		onError: (error) => toastError(m.toast_file_info_refresh_failed(), error),
	});

	return {
		refreshMediaFile: mutation.mutate,
		refreshMediaFileAsync: mutation.mutateAsync,
		refreshingMediaFileId: mutation.isPending ? mutation.variables : undefined,
	};
}
