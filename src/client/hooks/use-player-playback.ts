import type { TranscodeProgressResponse } from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { playbackSessionKeys, subtitleKeys } from "../utils/query-keys";

export function useSubtitleContent(subtitleId: string | undefined) {
	return useQuery({
		queryKey: subtitleKeys.content(subtitleId),
		staleTime: Number.POSITIVE_INFINITY,
		// Subtitle files are immutable per id, but a long watch session can select
		// hundreds of tracks; keep them long enough to avoid a re-download without
		// retaining every file until the tab closes.
		gcTime: 1000 * 60 * 30,
		queryFn: () => reelvault.subtitles.getContent(subtitleId ?? ""),
		enabled: Boolean(subtitleId),
	});
}

export function usePlaybackDiagnostics(sessionId: string, enabled: boolean, refetchInterval: number) {
	return useQuery({
		queryKey: playbackSessionKeys.diagnostics(sessionId),
		queryFn: () => reelvault.playbackSessions.getDiagnostics(sessionId),
		enabled: enabled && Boolean(sessionId),
		// A diagnostics endpoint that keeps failing must not be hammered every 2.5 s;
		// back off first, then stop so a transient blip is not permanent.
		refetchInterval: (query) => {
			if (!enabled) return false;
			if (query.state.fetchFailureCount >= 6) return false;
			if (query.state.fetchFailureCount >= 2) return 30_000;

			return refetchInterval;
		},
	});
}

export const TRANSCODE_POLL_INTERVAL_MS = 5000;

/**
 * The finished-encode definition shared with the finished notice: the realtime
 * transcode-progress events carry the updates now, so this no longer drives a
 * poll — it only decides when an encode counts as finished (99% tolerance).
 * Pending/inactive sessions are not finished because ffmpeg may not have
 * spawned yet (session init) or may be recovering from a crash.
 */
export function transcodePollInterval(data: TranscodeProgressResponse | undefined): typeof TRANSCODE_POLL_INTERVAL_MS | false {
	if (!data) return TRANSCODE_POLL_INTERVAL_MS;

	if (data.state === "completed") return false;

	if (data.progressPercent != null && data.progressPercent >= 99) return false;

	if (data.duration != null && data.duration > 0 && data.transcodedUntil / data.duration >= 0.99) return false;

	return TRANSCODE_POLL_INTERVAL_MS;
}

/**
 * Says once when a transcode that was running in this player has finished. The notice follows the
 * shared finished definition above, including the 99% tolerance.
 * A title that was already finished when the player opened stays silent.
 */
export function useTranscodeFinishedNotice(data: TranscodeProgressResponse | undefined) {
	const wasRunning = useRef(false);

	useEffect(() => {
		if (!data) return;

		const finished = transcodePollInterval(data) === false;
		if (finished && wasRunning.current) toast.success(m.player_transcode_finished());
		wasRunning.current = !finished;
	}, [data]);
}

/**
 * How far the server has gotten transcoding/remuxing — NOT the player buffer.
 * Realtime transcode-progress events write this cache entry directly; the
 * interval is only a slow safety net after repeated fetch failures.
 */
export function useTranscodeProgress(sessionId: string | undefined, enabled: boolean) {
	return useQuery({
		queryKey: playbackSessionKeys.transcodeProgress(sessionId ?? ""),
		queryFn: () => reelvault.playbackSessions.getTranscodeProgress(sessionId ?? ""),
		enabled: enabled && Boolean(sessionId),
		refetchInterval: (query) => {
			if (!(enabled && sessionId)) return false;

			// A missing/expired session answers 404 forever; back off, then stop
			// instead of polling a dead session forever.
			if (query.state.fetchFailureCount >= 6) return false;
			if (query.state.fetchFailureCount >= 2) return 30_000;

			return false;
		},
	});
}

export function useSubtitleSearch(mediaFileId: string, language: string) {
	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- on-demand provider search without cache invalidation
	return useMutation({
		mutationFn: () => reelvault.subtitles.lookup({ mediaFileId, language }),
		onError: (error) => toastError(m.player_subtitle_search_failed(), error),
	});
}

export function useSubtitleDownload(mediaFileId: string, onDownloaded: (subtitleId: string) => void) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ providerId, subtitleId }: { providerId: string; subtitleId: string }) =>
			reelvault.subtitles.downloadFromProvider({ mediaFileId, providerId, resultId: subtitleId }),
		onSuccess: async (subtitle) => {
			onDownloaded(subtitle.id);
			await queryClient.invalidateQueries({ queryKey: subtitleKeys.byMediaFile(mediaFileId) });
		},
		onError: (error) => toastError(m.player_subtitles_download_failed(), error),
	});
}

export function seekPlaybackSession(sessionId: string, position: number, signal?: AbortSignal) {
	return reelvault.playbackSessions.seek(sessionId, position, { signal });
}
