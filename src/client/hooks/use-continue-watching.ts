import type { ContinueWatchingItem } from "@reelvault/sdk/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { mePlaybackKeys, watchedHistoryKeys } from "../utils/query-keys";

export function useContinueWatching() {
	const queryClient = useQueryClient();
	// The dismissal itself is durable on the server. The paused list only keeps
	// the server-sent snapshot of a dismissed row so the UI can offer a restore
	// action — the server never returns dismissed titles in this response.
	const [pausedItems, setPausedItems] = useState<ContinueWatchingItem[]>([]);
	const query = useQuery({
		queryKey: mePlaybackKeys.continueWatching(),
		queryFn: () => reelvault.me.getContinueWatching(12),
		staleTime: 15_000,
	});
	const resetMutation = useMutation({
		mutationFn: (mediaFileId: string) => reelvault.me.resetPlaybackProgress(mediaFileId),
		onSuccess: async (_, mediaFileId) => {
			// Optimistic write from the mutation response — invalidating the same key
			// right after setQueryData would drop the fresh result (server response = truth).
			queryClient.setQueryData<typeof query.data>(mePlaybackKeys.continueWatching(), (current) =>
				current ? { ...current, data: current.data.filter((item) => item.mediaFileId !== mediaFileId) } : current,
			);
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.progressAll() }),
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.suggestionsAll() }),
				queryClient.invalidateQueries({ queryKey: watchedHistoryKeys.listAll() }),
			]);
			toast.success(m.toast_me_playback_progress_reset());
		},
		onError: (error) => toastError(m.toast_me_playback_reset_progress_failed(), error),
	});

	const dismissMutation = useMutation({
		mutationFn: (item: ContinueWatchingItem) => reelvault.me.dismissContinueWatching(item.metadata.id),
		// The server hides the title and keeps its resume positions, so only the row changes.
		onSuccess: (_, item) => {
			queryClient.setQueryData<typeof query.data>(mePlaybackKeys.continueWatching(), (current) =>
				current ? { ...current, data: current.data.filter((entry) => entry.metadata.id !== item.metadata.id) } : current,
			);
			setPausedItems((current) => [item, ...current.filter((entry) => entry.mediaFileId !== item.mediaFileId)]);
			toast.success(m.toast_me_playback_dismissed());
		},
		onError: (error) => toastError(m.toast_me_playback_dismiss_failed(), error),
	});

	// Writing progress after the dismissal is the server's existing way to bring
	// a dismissed title back (the new timestamp outranks the dismissal stamp).
	const restoreMutation = useMutation({
		mutationFn: (item: ContinueWatchingItem) => reelvault.me.updatePlaybackProgress(item.mediaFileId, { position: item.position }),
		onSuccess: async (_, item) => {
			setPausedItems((current) => current.filter((entry) => entry.mediaFileId !== item.mediaFileId));
			await queryClient.invalidateQueries({ queryKey: mePlaybackKeys.continueWatching() });
			toast.success(m.toast_me_playback_restored());
		},
		onError: (error) => toastError(m.toast_me_playback_restore_failed(), error),
	});

	const markAsWatchedMutation = useMutation({
		mutationFn: ({ mediaFileId, duration }: { mediaFileId: string; duration?: number }) =>
			reelvault.me.updatePlaybackProgress(mediaFileId, {
				position: duration && duration > 0 ? duration : Number.MAX_SAFE_INTEGER,
			}),
		onSuccess: async () => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.continueWatching() }),
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.progressAll() }),
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.suggestionsAll() }),
				queryClient.invalidateQueries({ queryKey: watchedHistoryKeys.listAll() }),
			]);
			toast.success(m.toast_me_playback_marked_watched());
		},
		onError: (error) => toastError(m.toast_me_playback_mark_watched_failed(), error),
	});

	return {
		query,
		items: query.data?.data ?? [],
		pausedItems,
		resetProgress: resetMutation.mutateAsync,
		isResetting: resetMutation.isPending,
		resettingMediaFileId: resetMutation.variables,
		dismiss: dismissMutation.mutateAsync,
		dismissingMetadataId: dismissMutation.variables?.metadata.id,
		restore: restoreMutation.mutateAsync,
		restoringMediaFileId: restoreMutation.variables?.mediaFileId,
		markAsWatched: markAsWatchedMutation.mutateAsync,
		isMarkingWatched: markAsWatchedMutation.isPending,
		markingMediaFileId: markAsWatchedMutation.variables?.mediaFileId,
	};
}
