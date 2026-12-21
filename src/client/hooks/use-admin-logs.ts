import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { pollWhile } from "../utils/poll-while";
import { emptyPagination, emptyToUndefined } from "../utils/query-helpers";
import { adminKeys } from "../utils/query-keys";

export function useAdminLogFiles(autoRefresh = true) {
	const queryClient = useQueryClient();
	const query = useQuery({
		queryKey: adminKeys.logFiles(),
		queryFn: () => reelvault.admin.logs.listFiles(),
		staleTime: 15_000,
		// No log files means nothing can change; the logs view also turns its
		// auto-refresh off in fullscreen, so the file list follows that gate.
		refetchInterval: pollWhile({
			enabled: autoRefresh,
			isActive: (data) => (data?.length ?? 0) > 0,
			activeMs: 60_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
		refetchIntervalInBackground: false,
	});

	const deleteMutation = useMutation({
		mutationFn: (fileId: string) => reelvault.admin.logs.deleteFile(fileId),
		onSuccess: async (_, fileId) => {
			toast.success(m.hooks_log_file_deleted({ fileId }));
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: adminKeys.logFiles() }),
				queryClient.invalidateQueries({ queryKey: adminKeys.logsAll }),
			]);
		},
		onError: (err, fileId) => {
			toastError(m.hooks_log_file_delete_error({ fileId }), err);
		},
	});

	const cleanupMutation = useMutation({
		mutationFn: (retentionDays?: number) => reelvault.admin.logs.bulkDeleteFiles(retentionDays),
		onSuccess: async (result) => {
			toast.success(m.hooks_logs_cleanup_done({ deleted: result.deletedCount, scanned: result.scannedCount }));
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: adminKeys.logFiles() }),
				queryClient.invalidateQueries({ queryKey: adminKeys.logsAll }),
				queryClient.invalidateQueries({ queryKey: adminKeys.logCleanupPreview() }),
			]);
		},
		onError: (err) => {
			toastError(m.hooks_logs_cleanup_error(), err);
		},
	});

	return {
		files: query.data ?? [],
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		error: query.error,
		refetch: query.refetch,
		deleteLogFile: deleteMutation.mutateAsync,
		isDeleting: deleteMutation.isPending,
		cleanupLogs: cleanupMutation.mutateAsync,
		isCleaningUp: cleanupMutation.isPending,
	};
}

interface UseAdminLogsParams {
	fileId?: string;
	level?: string;
	search?: string;
	module?: string;
	exclude?: string;
	from?: string;
	to?: string;
	page?: number;
	limit?: number;
}

export function useAdminLogs(params: UseAdminLogsParams = {}, autoRefresh = true) {
	const { fileId, level, search, module, exclude, from, to, page = 1, limit = 25 } = params;
	const effectiveLevel = level && level !== "all" ? level : undefined;

	const logsQuery = useQuery({
		queryKey: adminKeys.logs({ fileId, level: effectiveLevel, search, module, exclude, from, to, page, limit }),
		placeholderData: keepPreviousData,
		queryFn: () =>
			reelvault.admin.logs.list({
				fileId: emptyToUndefined(fileId),
				level: effectiveLevel,
				q: emptyToUndefined(search),
				module: emptyToUndefined(module),
				exclude: emptyToUndefined(exclude),
				from: emptyToUndefined(from),
				to: emptyToUndefined(to),
				limit,
				page,
			}),
		staleTime: 15_000,
		refetchInterval: autoRefresh
			? (queryState) => {
					if (queryState.state.fetchFailureCount >= 3) return false;
					if (queryState.state.fetchFailureCount >= 2) return 30_000;
					return 3000;
				}
			: false,
	});

	const empty = emptyPagination(limit);

	return {
		logs: logsQuery.data?.data ?? [],
		total: logsQuery.data?.total ?? empty.total,
		totalPages: logsQuery.data?.totalPages ?? empty.totalPages,
		truncated: logsQuery.data?.truncated ?? false,
		windowBytes: logsQuery.data?.windowBytes ?? 0,
		hasData: logsQuery.data !== undefined,
		isLoading: logsQuery.isLoading,
		isFetching: logsQuery.isFetching,
		error: logsQuery.error,
		refetch: logsQuery.refetch,
	};
}

/** What a log cleanup with the configured retention would remove right now. Nothing is removed. Read on each open. */
export function useLogCleanupPreview() {
	return useQuery({
		queryKey: adminKeys.logCleanupPreview(),
		queryFn: () => reelvault.admin.logs.bulkDeleteFiles(undefined, { dryRun: true }),
		staleTime: 0,
	});
}
