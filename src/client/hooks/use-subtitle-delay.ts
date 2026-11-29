import type { MediaFileSubtitleDelay, SeriesSubtitleDelay } from "@reelvault/sdk/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SubtitleDelayRequest } from "@/pages/player/utils/player-subtitle-delay";
import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";
import type { PlaybackViewWithChapters } from "../chapters-api";
import { reelvault } from "../client";
import { playbackSessionKeys, subtitleDelayKeys } from "../utils/query-keys";

type SavedDelay = MediaFileSubtitleDelay | SeriesSubtitleDelay;

interface SubtitleDelayMutationVariables {
	target: SubtitleDelayRequest;
	/** Passed so a reset can fall back to the series value while the request is in flight. */
	fallbackMs: number;
}

interface SubtitleDelayContext {
	queryKey: readonly unknown[];
	previousDelay: SavedDelay | undefined;
	viewKey: readonly unknown[];
	previousView: PlaybackViewWithChapters | undefined;
}

function delayKey(target: SubtitleDelayRequest) {
	return target.scope === "file" ? subtitleDelayKeys.file(target.id) : subtitleDelayKeys.series(target.id);
}

/**
 * Saved subtitle timing is server-owned: the queries read it, writes optimistically update the
 * cache, and a failed write restores the snapshot the server had before the attempt.
 */
export function useSubtitleDelay(mediaFileId: string, metadataId?: string | null) {
	const queryClient = useQueryClient();
	const fileDelay = useQuery({
		queryKey: subtitleDelayKeys.file(mediaFileId),
		queryFn: () => reelvault.me.getMediaFileSubtitleDelay(mediaFileId),
	});
	const seriesDelay = useQuery({
		queryKey: subtitleDelayKeys.series(metadataId ?? ""),
		queryFn: () => reelvault.me.getSeriesSubtitleDelay(metadataId ?? ""),
		enabled: Boolean(metadataId),
	});
	const mutation = useMutation({
		mutationFn: ({ target }: SubtitleDelayMutationVariables): Promise<SavedDelay> => {
			if (target.delayMs === null) {
				return target.scope === "file"
					? reelvault.me.resetMediaFileSubtitleDelay(target.id)
					: reelvault.me.resetSeriesSubtitleDelay(target.id);
			}

			return target.scope === "file"
				? reelvault.me.setMediaFileSubtitleDelay(target.id, target.delayMs)
				: reelvault.me.setSeriesSubtitleDelay(target.id, target.delayMs);
		},
		onMutate: async ({ target, fallbackMs }): Promise<SubtitleDelayContext> => {
			const queryKey = delayKey(target);
			const viewKey = playbackSessionKeys.playbackView(mediaFileId);
			await Promise.all([queryClient.cancelQueries({ queryKey }), queryClient.cancelQueries({ queryKey: viewKey })]);

			const previousDelay = queryClient.getQueryData<SavedDelay>(queryKey);
			const previousView = queryClient.getQueryData<PlaybackViewWithChapters>(viewKey);
			const nextDelayMs = target.delayMs ?? fallbackMs;
			queryClient.setQueryData<SavedDelay>(queryKey, (previous) =>
				previous && "mediaFileId" in previous
					? { ...previous, subtitleDelayMs: nextDelayMs }
					: { metadataId: target.id, subtitleDelayMs: nextDelayMs },
			);
			// Only a file override changes this file's effective shift directly; a series
			// change is picked up by the refetch below, which applies the server's fallback rules.
			if (target.scope === "file") {
				queryClient.setQueryData<PlaybackViewWithChapters>(viewKey, (previous) =>
					previous ? { ...previous, subtitleDelayMs: nextDelayMs } : previous,
				);
			}

			return { queryKey, previousDelay, viewKey, previousView };
		},
		onError: (error, _variables, context) => {
			if (context) {
				queryClient.setQueryData(context.queryKey, context.previousDelay);
				queryClient.setQueryData(context.viewKey, context.previousView);
			}
			toastError(m.player_subtitle_delay_save_failed(), error, m.common_network_error());
		},
		onSuccess: (saved, { target }) => {
			queryClient.setQueryData<SavedDelay>(delayKey(target), saved);
		},
		onSettled: async (_saved, _error, { target }) => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: delayKey(target) }),
				queryClient.invalidateQueries({ queryKey: playbackSessionKeys.playbackView(mediaFileId) }),
			]);
		},
	});

	return {
		fileDelayMs: fileDelay.data?.subtitleDelayMs,
		seriesDelayMs: metadataId ? (seriesDelay.data?.subtitleDelayMs ?? 0) : undefined,
		isSaving: mutation.isPending,
		save: (target: SubtitleDelayRequest, fallbackMs: number) => mutation.mutate({ target, fallbackMs }),
	};
}
