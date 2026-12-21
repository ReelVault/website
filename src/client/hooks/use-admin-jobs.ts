import type { PurgeWorkerHistoryOptions, WorkerJob } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { keepPreviousData, skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import { pollWhile } from "../utils/poll-while";
import { adminKeys } from "../utils/query-keys";
import { TERMINAL_OPERATION_STATUSES } from "../utils/worker-status";

// Realtime worker events (created/progress/completed/failed) drive the
// operations list, the active-operations badge and the single-operation
// header, so those views do not poll while healthy: their refetchInterval is
// `pollWhile({ isActive: () => false, … })` below — only a slow safety net
// after repeated fetch failures, then it stops entirely. `activeMs` is never
// reached there because `isActive` always fails; `failureMs` is the net.

export function invalidateWorkerQueries(queryClient: QueryClient, operationId?: string) {
	return Promise.all([
		queryClient.invalidateQueries({ queryKey: adminKeys.workerOperations() }),
		operationId ? queryClient.invalidateQueries({ queryKey: adminKeys.workerOperation(operationId) }) : Promise.resolve(),
		operationId ? queryClient.invalidateQueries({ queryKey: adminKeys.workerOperationJobs(operationId) }) : Promise.resolve(),
		queryClient.invalidateQueries({ queryKey: adminKeys.workers() }),
	]);
}

export function useAdminOperationJobs(
	operationId?: string,
	options: {
		page?: number;
		limit?: number;
		status?: "pending" | "running" | "completed" | "failed" | "cancelled";
		q?: string;
	} = {},
	autoRefresh = true,
) {
	const query = useQuery({
		queryKey: adminKeys.workerOperationJobs(operationId ?? "none", options),
		placeholderData: keepPreviousData,
		enabled: Boolean(operationId),
		queryFn: operationId ? () => reelvault.admin.workers.listOperationJobs(operationId, options) : skipToken,
		staleTime: 15_000,
		// Deliberate exception: per-job percent is not in the `worker:progress`
		// invalidation payload, and adding the jobs prefix there would refetch
		// this list on every coalesce window (≤400 ms) instead of every 5 s.
		refetchInterval: pollWhile({
			enabled: autoRefresh,
			isActive: (data) => data?.data.some((i: WorkerJob) => i.status === "pending" || i.status === "running") ?? false,
			activeMs: 5_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});

	return {
		items: query.data?.data ?? [],
		summary: query.data?.summary ?? { total: 0, pending: 0, running: 0, completed: 0, failed: 0, cancelled: 0 },
		total: query.data?.total ?? 0,
		totalPages: query.data?.totalPages ?? 0,
		page: query.data?.page ?? 1,
		limit: query.data?.limit ?? 50,
		query,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		isError: query.isError,
		refetch: query.refetch,
	};
}

export function useAdminActiveOperations(autoRefresh = true) {
	return useQuery({
		queryKey: adminKeys.workerOperations({ page: 1, limit: 50, status: "active" }),
		queryFn: () => reelvault.admin.workers.listOperations({ page: 1, limit: 50, status: "active" }),
		staleTime: 5_000,
		// Realtime operation events drive this list; no steady poll (see the
		// note above invalidateWorkerQueries).
		refetchInterval: pollWhile({
			isActive: () => false,
			activeMs: 30_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
			enabled: autoRefresh,
		}),
	});
}

/** Cancel/resume actions for a single worker operation, shared by every view that renders operation cards. */
export function useWorkerOperationActions() {
	const queryClient = useQueryClient();

	const cancelMutation = useMutation({
		mutationFn: (id: string) => reelvault.admin.workers.cancelOperation(id),
		onSuccess: async (_, id) => {
			await invalidateWorkerQueries(queryClient, id);
		},
		onError: (error) => {
			toastError(m.toast_operation_cancel_failed(), error);
		},
	});

	const resumeMutation = useMutation({
		mutationFn: (id: string) => reelvault.admin.workers.resumeOperation(id),
		onSuccess: async (data, id) => {
			toast.success(m.toast_operation_resumed({ count: data.resumed }));
			await invalidateWorkerQueries(queryClient, id);
		},
		onError: (error) => {
			toastError(m.toast_operation_resume_failed(), error);
		},
	});

	const retryMutation = useMutation({
		mutationFn: (jobId: string) => reelvault.admin.workers.retryJob(jobId),
		onSuccess: async () => {
			toast.success(m.admin_workers_retry_queued_toast());
			await invalidateWorkerQueries(queryClient);
		},
		onError: (error) => {
			toastError(m.admin_workers_retry_failed_toast(), error);
		},
	});

	return {
		retryJob: retryMutation.mutateAsync,
		retryingJobId: retryMutation.isPending ? retryMutation.variables : undefined,
		cancelOperation: cancelMutation.mutateAsync,
		cancellingOperationId: cancelMutation.isPending ? cancelMutation.variables : undefined,
		resumeOperation: resumeMutation.mutateAsync,
		resumingOperationId: resumeMutation.isPending ? resumeMutation.variables : undefined,
	};
}

export function useAdminJobs(
	operationId?: string,
	limit = 25,
	autoRefresh = true,
	status?: "pending" | "running" | "completed" | "failed" | "cancelled",
	page = 1,
) {
	const operationsQuery = useQuery({
		queryKey: adminKeys.workerOperations({ page, limit, status }),
		placeholderData: keepPreviousData,
		queryFn: () => reelvault.admin.workers.listOperations({ page, limit, status }),
		staleTime: 15_000,
		// Realtime operation events drive this list; no steady poll.
		refetchInterval: pollWhile({
			isActive: () => false,
			activeMs: 30_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
			enabled: autoRefresh,
		}),
	});

	const operationQuery = useQuery({
		queryKey: adminKeys.workerOperation(operationId ?? "none"),
		enabled: Boolean(operationId),
		queryFn: operationId ? () => reelvault.admin.workers.getOperation(operationId) : skipToken,
		staleTime: 15_000,
		// The header percent rides on `worker:progress` (which invalidates the
		// operation prefix); no steady poll.
		refetchInterval: pollWhile({
			isActive: () => false,
			activeMs: 30_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
			enabled: autoRefresh,
		}),
	});

	const operationItemsQuery = useQuery({
		queryKey: adminKeys.workerOperationJobs(operationId ?? "none"),
		enabled: Boolean(operationId),
		queryFn: operationId ? () => reelvault.admin.workers.listOperationJobs(operationId) : skipToken,
		staleTime: 15_000,
		// Same deliberate exception as useAdminOperationJobs above: per-job
		// percent stays on a gated 5 s poll while the operation runs.
		refetchInterval: pollWhile({
			enabled: autoRefresh,
			isActive: () => {
				const opStatus = operationQuery.data?.status;

				return Boolean(opStatus && !TERMINAL_OPERATION_STATUSES.has(opStatus));
			},
			activeMs: 5_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});

	return {
		operations: operationsQuery.data?.data ?? [],
		total: operationsQuery.data?.total ?? 0,
		totalPages: operationsQuery.data?.totalPages ?? 1,
		page: operationsQuery.data?.page ?? page,
		limit: operationsQuery.data?.limit ?? limit,
		operationsQuery,
		operation: operationQuery.data,
		operationItems: operationItemsQuery.data?.data ?? [],
		operationJobs: operationItemsQuery.data?.data ?? [],
		operationItemsSummary: operationItemsQuery.data?.summary,
		operationJobsSummary: operationItemsQuery.data?.summary,
		operationQuery,
		operationItemsQuery,
		operationJobsQuery: operationItemsQuery,
		isRefetching: operationsQuery.isRefetching || operationQuery.isRefetching || operationItemsQuery.isRefetching,
		...useWorkerOperationActions(),
	};
}

/** Cancels every queued/running worker operation — the "stop the flood" button. */
export function useCancelAllWorkerOperations() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: () => reelvault.admin.workers.bulkCancelOperations(),
		onSuccess: async (data) => {
			if (data.cancelledCount > 0) {
				toast.info(m.hooks_jobs_cancelled_count({ count: data.cancelledCount }));
			} else {
				toast.info(m.hooks_no_active_operations());
			}

			await invalidateWorkerQueries(queryClient);
		},
		onError: (error) => {
			toastError(m.toast_operation_cancel_failed_short(), error);
		},
	});
}

/** Counts what a history purge with these options would delete. Nothing is removed. */
export function useWorkerHistoryPurgePreview(options: PurgeWorkerHistoryOptions, enabled: boolean) {
	return useQuery({
		queryKey: adminKeys.workerHistoryPurgePreview(options.status ?? "all_terminal", options.olderThanDays ?? 0),
		queryFn: () => reelvault.admin.workers.bulkDeleteJobHistory({ ...options, dryRun: true }),
		enabled,
		placeholderData: keepPreviousData,
	});
}

export function usePurgeWorkerHistory() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (options?: PurgeWorkerHistoryOptions) => reelvault.admin.workers.bulkDeleteJobHistory(options),
		onSuccess: async (data) => {
			toast.success(m.hooks_history_cleared_full({ operations: data.deletedOperationsCount, jobs: data.deletedJobsCount }));
			await Promise.all([
				invalidateWorkerQueries(queryClient),
				queryClient.invalidateQueries({ queryKey: adminKeys.workerHistoryPurgePreviewAll() }),
			]);
		},
		onError: (error) => {
			toastError(m.hooks_worker_history_clear_failed(), error);
		},
	});
}
