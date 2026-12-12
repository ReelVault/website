import type { ContinueWatchingItem } from "@reelvault/sdk/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { m } from "@/paraglide/messages";
import { type ContinueWatchingSort, readContinueWatchingSort, saveContinueWatchingSort } from "@/utils/continue-watching-sort";
import { toast } from "@/utils/toast-facade";
import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { mePlaybackKeys, watchedHistoryKeys } from "../utils/query-keys";

export function useContinueWatching() {
	const queryClient = useQueryClient();
	const [sort, setSort] = useState<ContinueWatchingSort>(readContinueWatchingSort);
	const continueWatchingKey = mePlaybackKeys.continueWatching(sort.sortBy, sort.sortOrder);
	// One request carries both the visible and the dismissed (paused) rows; the
	// server stamps the latter with `dismissedAt` and keeps its server-side order.
	const query = useQuery({
		queryKey: continueWatchingKey,
		queryFn: () => reelvault.me.getContinueWatching({ ...sort, includeDismissed: true, limit: 12 }),
		staleTime: 15_000,
	});

	const changeSort = (next: ContinueWatchingSort) => {
		saveContinueWatchingSort(next);
		setSort(next);
	};

	const items = query.data?.data.filter((item) => !item.dismissedAt) ?? [];
	const pausedItems = query.data?.data.filter((item) => Boolean(item.dismissedAt)) ?? [];

	const resetMutation = useMutation({
		mutationFn: (mediaFileId: string) => reelvault.me.resetPlaybackProgress(mediaFileId),
		onSuccess: async (_, mediaFileId) => {
			// Optimistic write from the mutation response — invalidating the same key
			// right after setQueryData would drop the fresh result (server response = truth).
			queryClient.setQueryData<typeof query.data>(continueWatchingKey, (current) =>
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

	// Writing progress after the dismissal is the server's existing way to bring
	// a dismissed title back (the new timestamp outranks the dismissal stamp).
	const restoreMutation = useMutation({
		mutationFn: (item: ContinueWatchingItem) => reelvault.me.updatePlaybackProgress(item.mediaFileId, { position: item.position }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: continueWatchingKey });
			toast.success(m.toast_me_playback_restored());
		},
		onError: (error) => toastError(m.toast_me_playback_restore_failed(), error),
	});

	const dismissMutation = useMutation({
		mutationFn: (item: ContinueWatchingItem) => reelvault.me.dismissContinueWatching(item.metadata.id),
		onSuccess: async (_, item) => {
			// The dismissed row stays in the same response with a `dismissedAt` stamp.
			await queryClient.invalidateQueries({ queryKey: continueWatchingKey });
			toast.success(m.toast_me_playback_dismissed(), {
				duration: 8000,
				action: { label: m.common_undo(), onClick: () => restoreMutation.mutate(item) },
			});
		},
		onError: (error) => toastError(m.toast_me_playback_dismiss_failed(), error),
	});

	const pinMutation = useMutation({
		mutationFn: async ({ metadataId, pinned }: { metadataId: string; pinned: boolean }) => {
			if (pinned) await reelvault.me.unpinContinueWatching(metadataId);
			else await reelvault.me.pinContinueWatching(metadataId);
		},
		onSuccess: async (_, { pinned }) => {
			// The server returns pinned titles first; refetching keeps that order authoritative.
			await queryClient.invalidateQueries({ queryKey: continueWatchingKey });
			toast.success(pinned ? m.toast_me_cw_unpinned() : m.toast_me_cw_pinned());
		},
		onError: (error) => toastError(m.toast_me_cw_pin_failed(), error),
	});

	const markAsWatchedMutation = useMutation({
		mutationFn: ({ mediaFileId, duration }: { mediaFileId: string; duration?: number }) =>
			reelvault.me.updatePlaybackProgress(mediaFileId, {
				position: duration && duration > 0 ? duration : Number.MAX_SAFE_INTEGER,
			}),
		onSuccess: async () => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: continueWatchingKey }),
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
		sort,
		changeSort,
		items,
		pausedItems,
		resetProgress: resetMutation.mutateAsync,
		isResetting: resetMutation.isPending,
		resettingMediaFileId: resetMutation.variables,
		dismiss: dismissMutation.mutateAsync,
		dismissingMetadataId: dismissMutation.variables?.metadata.id,
		restore: restoreMutation.mutateAsync,
		restoringMediaFileId: restoreMutation.variables?.mediaFileId,
		togglePin: pinMutation.mutate,
		pinningMetadataId: pinMutation.variables?.metadataId,
		markAsWatched: markAsWatchedMutation.mutateAsync,
		isMarkingWatched: markAsWatchedMutation.isPending,
		markingMediaFileId: markAsWatchedMutation.variables?.mediaFileId,
	};
}
