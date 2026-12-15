import type { MediaFilePreferences, SeriesPreferences } from "@reelvault/sdk/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SubtitleDelayRequest } from "@/pages/player/utils/player-subtitle-delay";
import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { subtitleDelayKeys } from "../utils/query-keys";

type SavedDelay = MediaFilePreferences | SeriesPreferences;

interface SubtitleDelayMutationVariables {
	target: SubtitleDelayRequest;
	/** Passed so a reset can fall back to the series value while the request is in flight. */
	fallbackMs: number;
}

interface SubtitleDelayContext {
	queryKey: readonly unknown[];
	previousDelay: SavedDelay | undefined;
}

function delayKey(target: SubtitleDelayRequest) {
	return target.scope === "file" ? subtitleDelayKeys.file(target.id) : subtitleDelayKeys.series(target.id);
}

/** One file's effective subtitle shift (`MediaFilePreferences.subtitleDelayMs` includes the series fallback). */
const mediaFileSubtitleDelayQueryOptions = (mediaFileId: string) => ({
	queryKey: subtitleDelayKeys.file(mediaFileId),
	queryFn: () => reelvault.me.getMediaFilePreferences(mediaFileId),
});

export function useMediaFileSubtitleDelay(mediaFileId: string) {
	return useQuery(mediaFileSubtitleDelayQueryOptions(mediaFileId));
}

/**
 * Saved subtitle timing is server-owned: the queries read it, writes optimistically update the
 * cache, and a failed write restores the snapshot the server had before the attempt.
 */
export function useSubtitleDelay(mediaFileId: string, metadataId?: string | null) {
	const queryClient = useQueryClient();
	const fileDelay = useMediaFileSubtitleDelay(mediaFileId);
	const seriesDelay = useQuery({
		queryKey: subtitleDelayKeys.series(metadataId ?? ""),
		queryFn: () => reelvault.me.getSeriesPreferences(metadataId ?? ""),
		enabled: Boolean(metadataId),
	});
	const mutation = useMutation({
		mutationFn: ({ target }: SubtitleDelayMutationVariables): Promise<SavedDelay> => {
			const body = { subtitleDelayMs: target.delayMs };

			return target.scope === "file"
				? reelvault.me.updateMediaFilePreferences(target.id, body)
				: reelvault.me.updateSeriesPreferences(target.id, body);
		},
		onMutate: async ({ target, fallbackMs }): Promise<SubtitleDelayContext> => {
			const queryKey = delayKey(target);
			await queryClient.cancelQueries({ queryKey });

			const previousDelay = queryClient.getQueryData<SavedDelay>(queryKey);
			const nextDelayMs = target.delayMs ?? fallbackMs;
			queryClient.setQueryData<SavedDelay>(queryKey, (previous) => (previous ? { ...previous, subtitleDelayMs: nextDelayMs } : previous));

			return { queryKey, previousDelay };
		},
		onError: (error, _variables, context) => {
			if (context) {
				queryClient.setQueryData(context.queryKey, context.previousDelay);
			}
			toastError(m.player_subtitle_delay_save_failed(), error, m.common_network_error());
		},
		onSuccess: (saved, { target }) => {
			queryClient.setQueryData<SavedDelay>(delayKey(target), saved);
		},
		onSettled: async (_saved, _error, { target }) => {
			// A series write changes this file's effective shift through the server fallback,
			// so the file read revalidates as well (the same key for a file write).
			const fileKey = subtitleDelayKeys.file(mediaFileId);
			const keys = target.scope === "series" ? [delayKey(target), fileKey] : [delayKey(target)];
			await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
		},
	});

	return {
		fileDelayMs: fileDelay.data?.subtitleDelayMs,
		seriesDelayMs: metadataId ? (seriesDelay.data?.subtitleDelayMs ?? 0) : undefined,
		isSaving: mutation.isPending,
		save: (target: SubtitleDelayRequest, fallbackMs: number) => mutation.mutate({ target, fallbackMs }),
	};
}
