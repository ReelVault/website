import type { MediaFileSorting, ReassignMediaFile, UpdateMediaFile, WorkerOperation } from "@reelvault/sdk";
import { keepPreviousData, type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { startTransition, useEffect, useRef, useState } from "react";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { libraryDetailQueryOptions } from "../library-queries";
import { adminMediaFileFields } from "../utils/fields";
import { pollWhile } from "../utils/poll-while";
import { emptyToUndefined } from "../utils/query-helpers";
import { adminKeys, mediaKeys, mePlaybackKeys, metadataKeys, seasonKeys } from "../utils/query-keys";
import { TERMINAL_OPERATION_STATUSES } from "../utils/worker-status";
import { useBulkDelete, useBulkRefresh } from "./use-bulk-refresh";

export type AdminMediaFileSortBy = NonNullable<MediaFileSorting["sortBy"]>;

interface UseAdminMediaFilesParams {
	page?: number;
	limit?: number;
	fileName?: string;
	libraryId?: string;
	sortBy?: AdminMediaFileSortBy;
	sortOrder?: "asc" | "desc";
}

export const adminMediaFilesQueryOptions = ({
	page = 1,
	limit = 20,
	fileName,
	libraryId,
	sortBy = "updatedAt",
	sortOrder = "desc",
}: UseAdminMediaFilesParams = {}) => ({
	queryKey: mediaKeys.adminFiles({ page, limit, fileName, libraryId, sortBy, sortOrder }),
	placeholderData: keepPreviousData,
	queryFn: () =>
		reelvault.media.list({
			page,
			limit,
			fileName: emptyToUndefined(fileName),
			libraryId,
			sortBy,
			sortOrder,
			// The admin list card renders these only — dropping videoStreams and
			// metadata skips the widest relation hydration server-side.
			fields: adminMediaFileFields,
			include: ["configuration"],
		}),
	staleTime: 15_000,
});

export function useAdminMediaFiles(params: UseAdminMediaFilesParams = {}) {
	const queryClient = useQueryClient();
	const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
	const { page = 1 } = params;

	const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useQuery(adminMediaFilesQueryOptions(params));

	const deleteMutation = useMutation({
		mutationFn: async (mediaFileId: string) => {
			setDeletingIds((prev) => new Set(prev).add(mediaFileId));
			await reelvault.media.delete(mediaFileId);
		},
		onSuccess: async (_, mediaFileId) => {
			toast.success(m.toast_media_file_deleted());
			queryClient.removeQueries({ queryKey: mediaKeys.adminFile(mediaFileId) });
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFiles() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
			]);
		},
		onError: (err) => {
			toastError(m.user_failed_to_delete_file(), err);
		},
		onSettled: (_, __, mediaFileId) => {
			setDeletingIds((prev) => {
				const next = new Set(prev);
				next.delete(mediaFileId);

				return next;
			});
		},
	});

	return {
		mediaFiles: data?.data ?? [],
		total: data?.total ?? 0,
		totalPages: data?.totalPages ?? 0,
		currentPage: data?.page ?? page,
		hasData: data !== undefined,
		isLoading,
		isFetching,
		isPlaceholderData,
		error,
		refetch,
		deletingIds,
		deleteMediaFile: deleteMutation.mutateAsync,
	};
}

export function useAdminMediaFile(mediaFileId: string) {
	return useQuery({
		queryKey: mediaKeys.adminFile(mediaFileId),
		enabled: Boolean(mediaFileId),
		// The sidebar draws the video/audio streams and the editor shows the server path,
		// opt-in fragments in 1.7.
		queryFn: () => reelvault.media.get(mediaFileId, { include: ["streams", "configuration"] }),
		staleTime: 120_000,
	});
}

/** The library of one media file: the by-id response carries only `libraryId`. */
export function useMediaFileLibrary(libraryId: string | undefined) {
	return useQuery({
		...libraryDetailQueryOptions(libraryId ?? ""),
		enabled: Boolean(libraryId),
	});
}

export function useAdminUpdateMediaFile() {
	const queryClient = useQueryClient();

	const mutation = useMutation({
		mutationFn: ({ mediaFileId, body }: { mediaFileId: string; body: UpdateMediaFile }) => reelvault.media.update(mediaFileId, body),
		onSuccess: async (_, { mediaFileId }) => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFiles() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFile(mediaFileId) }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
			]);
			toast.success(m.hooks_changes_saved());
		},
		onError: (err) => {
			toastError(m.toast_media_save_failed(), err);
		},
	});

	return {
		updateMediaFile: mutation.mutateAsync,
		isUpdating: mutation.isPending,
	};
}

interface OperationResultParams {
	operationId: string | undefined;
	mediaFileId: string | undefined;
	operation: WorkerOperation | undefined;
	completedRef: { current: string | null };
	queryClient: QueryClient;
}

/** Poll results are external events; the effect lives outside the caller's component body. */
function useApplyOperationResult({ operationId, mediaFileId, operation, completedRef, queryClient }: OperationResultParams): void {
	useEffect(() => {
		if (!(operationId && operation) || completedRef.current === operationId) return;

		const opStatus = operation.status;
		if (opStatus === "completed") {
			completedRef.current = operationId;
			// Transition keeps the post-refresh invalidation refetches non-blocking.
			startTransition(async () => {
				await Promise.all([
					queryClient.invalidateQueries({ queryKey: mediaKeys.adminFile(mediaFileId ?? "") }),
					queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
					queryClient.invalidateQueries({ queryKey: mePlaybackKeys.progressAll() }),
					queryClient.invalidateQueries({ queryKey: mePlaybackKeys.continueWatching() }),
					queryClient.invalidateQueries({ queryKey: seasonKeys.progressAll() }),
				]);
			});
			toast.success(m.toast_media_info_refreshed());
		}

		if (opStatus === "failed" || opStatus === "cancelled") {
			completedRef.current = operationId;
			toast.error(opStatus === "failed" ? m.toast_media_refresh_failed() : m.toast_media_refresh_cancelled());
		}
	}, [operationId, mediaFileId, operation, completedRef, queryClient]);
}

export function useAdminRefreshMediaFile() {
	const queryClient = useQueryClient();
	const [refreshState, setRefreshState] = useState<{
		operationId?: string;
		mediaFileId?: string;
	}>({});
	const completedOperationRef = useRef<string | null>(null);

	const mutation = useMutation({
		mutationFn: (mediaFileId: string) => reelvault.media.refresh(mediaFileId),
		onSuccess: async (operation, mediaFileId) => {
			setRefreshState({
				operationId: operation.operationId,
				mediaFileId,
			});
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFiles() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFile(mediaFileId) }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
			]);
			toast.success(m.toast_media_refresh_scheduled());
		},
		onError: (err) => {
			toastError(m.toast_media_refresh_schedule_failed(), err);
		},
	});
	const operationQuery = useQuery({
		queryKey: adminKeys.workerOperation(refreshState.operationId ?? "none"),
		enabled: Boolean(refreshState.operationId),
		queryFn: () => reelvault.admin.workers.getOperation(refreshState.operationId ?? ""),
		staleTime: 15_000,
		refetchInterval: pollWhile({
			isActive: (data) => {
				const status = data?.status;

				return !(status && TERMINAL_OPERATION_STATUSES.has(status));
			},
			activeMs: 2_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});
	useApplyOperationResult({
		operationId: refreshState.operationId,
		mediaFileId: refreshState.mediaFileId,
		operation: operationQuery.data,
		completedRef: completedOperationRef,
		queryClient,
	});

	return {
		refreshMediaFile: mutation.mutateAsync,
		isRefreshing: mutation.isPending,
		refreshStatus: operationQuery.data?.status,
	};
}

export function useAdminRefreshAllMediaFiles() {
	const queryClient = useQueryClient();
	const mutation = useMutation({
		mutationFn: () => reelvault.media.bulkRefreshAll(),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: mediaKeys.adminFiles() });
			toast.success(m.toast_media_all_refresh_scheduled());
		},
		onError: (err) => toastError(m.toast_media_bulk_refresh_failed(), err),
	});

	return { refreshAllMediaFiles: mutation.mutateAsync, isRefreshingAll: mutation.isPending };
}

/** Queues a technical refresh for the selected media files, in requests of up to 50 ids. */
export function useBulkDeleteMediaFiles() {
	return useBulkDelete({
		send: (mediaFileIds, force) => reelvault.media.bulkDelete(mediaFileIds, { force }),
		invalidationKeys: [mediaKeys.adminFiles(), metadataKeys.adminAll()],
		successMessage: (count) => m.admin_bulk_files_deleted({ count }),
	});
}

export function useBulkRefreshMediaFiles() {
	return useBulkRefresh({
		send: (mediaFileIds) => reelvault.media.bulkRefresh(mediaFileIds),
		invalidationKeys: [mediaKeys.adminFiles()],
		successMessage: (count) => m.admin_bulk_files_queued({ count }),
	});
}

export function useAdminScanMediaFile() {
	const queryClient = useQueryClient();
	const mutation = useMutation({
		mutationFn: ({ mediaFileId, durationSeconds }: { mediaFileId: string; durationSeconds?: number | null }) =>
			reelvault.media.scan(mediaFileId, { durationSeconds }),
		onSuccess: async (_, { mediaFileId }) => {
			toast.success(m.toast_media_scan_finished());
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFiles() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFile(mediaFileId) }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
			]);
		},
		onError: (err) => {
			toastError(m.toast_media_scan_error(), err);
		},
	});

	return {
		scanMediaFile: mutation.mutateAsync,
		isScanning: mutation.isPending,
		scanResult: mutation.data,
		resetScan: mutation.reset,
	};
}

export function useAdminReassignMediaFile() {
	const queryClient = useQueryClient();

	const mutation = useMutation({
		mutationFn: ({ mediaFileId, body }: { mediaFileId: string; body: ReassignMediaFile }) => reelvault.media.reassign(mediaFileId, body),
		onSuccess: async (_, { mediaFileId, body }) => {
			const invalidations = [
				// The media-files family (by-metadata / by-episode / details-modal)
				// holds the old + new relations.
				queryClient.invalidateQueries({ queryKey: mediaKeys.files() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFiles() }),
				queryClient.invalidateQueries({ queryKey: mediaKeys.adminFile(mediaFileId) }),
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.progressAll() }),
				queryClient.invalidateQueries({ queryKey: mePlaybackKeys.continueWatching() }),
				// Reassigning the file moves its progress (and watched count) between titles.
				queryClient.invalidateQueries({ queryKey: seasonKeys.progressAll() }),
			];
			if (body.targetMetadataId) {
				invalidations.push(queryClient.invalidateQueries({ queryKey: metadataKeys.details(body.targetMetadataId) }));
			}

			await Promise.all(invalidations);
			toast.success(m.toast_media_assignment_changed());
		},
		onError: (err) => {
			console.error("Reassign media file failed:", err);
			toastError(m.toast_media_assignment_change_failed(), err);
		},
	});

	return {
		reassignMediaFile: mutation.mutateAsync,
		isReassigning: mutation.isPending,
	};
}
