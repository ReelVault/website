import type { BulkResult, DownloadJob } from "@reelvault/sdk";
import type { DownloadItemResult, DownloadsListQuery, SmartDownloadBody } from "@reelvault/sdk/client";
import { ReelVaultError } from "@reelvault/sdk/client";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { DOWNLOADS_DEFAULT_SORT_BY, DOWNLOADS_DEFAULT_SORT_ORDER, DOWNLOADS_PAGE_SIZE } from "@/types/search-params";
import { toast } from "@/utils/toast-facade";

import { toastError } from "../../utils/toast-utils";
import { lazyTranslateCode } from "../../utils/translate-error-lazy";
import { reelvault } from "../client";
import { chunkDownloadIds, summarizeBulkResults } from "../utils/download-batch";
import { pollWhile } from "../utils/poll-while";
import { downloadKeys } from "../utils/query-keys";
import { useRealtimeConnected } from "./use-realtime";

export type DownloadQuality = "original" | "1080p-high" | "720p-mobile" | "480p-low";

/** The bulk job action the downloads manager can run on a selection. */
export type DownloadBulkAction = "cancel" | "retry" | "delete";

/** UI filters include an all sentinel; the server only accepts concrete values. */
export type DownloadsListParams = Omit<DownloadsListQuery, "status" | "type"> & {
	status?: DownloadsListQuery["status"] | "all";
	type?: DownloadsListQuery["type"] | "all";
};

/** Default list params of the user downloads page; an empty URL search prefetches exactly this. */
export const defaultDownloadsListParams: DownloadsListParams = {
	page: 1,
	limit: DOWNLOADS_PAGE_SIZE,
	sortBy: DOWNLOADS_DEFAULT_SORT_BY,
	sortOrder: DOWNLOADS_DEFAULT_SORT_ORDER,
};

export function downloadListQuery(params: DownloadsListParams): DownloadsListQuery {
	const query: DownloadsListQuery = {};

	if (params.page !== undefined) query.page = params.page;
	if (params.limit !== undefined) query.limit = params.limit;
	if (params.status !== undefined && params.status !== "all") query.status = params.status;
	if (params.type !== undefined && params.type !== "all") query.type = params.type;
	if (params.sortBy !== undefined) query.sortBy = params.sortBy;
	if (params.sortOrder !== undefined) query.sortOrder = params.sortOrder;
	if (params.q !== undefined && params.q.trim() !== "") query.q = params.q;
	// The row draws the display title/type fields the core download row no longer carries.
	query.include = ["display"];

	return query;
}

export const userDownloadsQueryOptions = (params: DownloadsListParams = {}) => ({
	queryKey: Object.keys(params).length > 0 ? downloadKeys.listParams(params) : downloadKeys.listAll(),
	queryFn: () => reelvault.downloads.list(downloadListQuery(params)),
});

export function useUserDownloads(params: DownloadsListParams = {}, options?: { enabled?: boolean }) {
	const connected = useRealtimeConnected();

	return useQuery({
		...userDownloadsQueryOptions(params),
		enabled: options?.enabled,
		select: (response) => response.data,
		placeholderData: keepPreviousData,
		// Realtime download events drive the refresh; this interval is only a
		// slow safety net after repeated fetch failures, never a steady poll,
		// and only while disconnected — while connected the events refetch.
		refetchInterval: pollWhile({
			enabled: !connected,
			isActive: () => false,
			activeMs: 30_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});
}

/** Pagination facts from the server page; the list itself is read by `useUserDownloads`. */
export function useUserDownloadsPageInfo(params: DownloadsListParams = {}) {
	return useQuery({
		...userDownloadsQueryOptions(params),
		select: (response) => ({
			page: response.page,
			total: response.total,
			totalPages: response.totalPages,
			hasMore: response.hasMore,
		}),
	});
}

/** Storage the finished downloads use against the profile's limit, read from a cached downloads page response. */
export function useUserDownloadQuota(params: DownloadsListParams = defaultDownloadsListParams) {
	return useQuery({
		...userDownloadsQueryOptions(params),
		select: (response) => response.quota,
	});
}

export function usePrepareDownload() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (payload: { mediaFileId: string; quality?: DownloadQuality }) => {
			return await reelvault.downloads.create({
				mediaFileId: payload.mediaFileId,
				quality: payload.quality,
			});
		},
		onSuccess: async (data) => {
			queryClient.setQueryData(downloadKeys.status(data.id), data);
			await queryClient.invalidateQueries({ queryKey: downloadKeys.listAll() });
		},
		onError: (error) => {
			toastError(m.toast_download_prepare_failed(), error, m.toast_plugins_unexpected_error());
		},
	});
}

export function useDownloadJobStatus(jobId: string | null | undefined) {
	const connected = useRealtimeConnected();

	return useQuery<DownloadJob | null>({
		queryKey: downloadKeys.status(jobId),
		queryFn: async () => {
			if (!jobId) return null;

			try {
				return await reelvault.downloads.getDownloadStatus(jobId);
			} catch (error) {
				// A missing job (or another profile's) rejects with 404 instead of answering null.
				if (error instanceof ReelVaultError && error.status === 404) return null;

				throw error;
			}
		},
		enabled: Boolean(jobId),
		// Realtime download events drive the refresh; this interval is only a
		// slow safety net after repeated fetch failures, never a steady poll,
		// and only while disconnected — while connected the events refetch.
		refetchInterval: pollWhile({
			enabled: !connected,
			isActive: () => false,
			activeMs: 30_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});
}

export function useRetryDownload() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (jobId: string) => {
			return await reelvault.downloads.retry(jobId);
		},
		onSuccess: async (job) => {
			queryClient.setQueryData(downloadKeys.status(job.id), job);
			toast.success(m.toast_download_retry_started());
			await queryClient.invalidateQueries({ queryKey: downloadKeys.listAll() });
		},
		onError: (error) => {
			toastError(m.toast_download_retry_failed(), error, m.toast_plugins_unexpected_error());
		},
	});
}

export function useDeleteDownload() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (jobId: string) => {
			return await reelvault.downloads.delete(jobId);
		},
		onError: (error) => {
			toastError(m.toast_download_delete_failed(), error, m.toast_plugins_unexpected_error());
		},
		onSuccess: async (_, jobId) => {
			queryClient.removeQueries({ queryKey: downloadKeys.status(jobId) });
			await queryClient.invalidateQueries({ queryKey: downloadKeys.listAll() });
		},
	});
}

/** Read-only count of finished downloads the server's watched sweep would remove right now. */
export function useAutoDeletePreview() {
	return useQuery({
		queryKey: downloadKeys.autoDeletePreview(),
		queryFn: () => reelvault.downloads.getAutoDeletePreview(),
		staleTime: 0,
	});
}

/** Pins or unpins one of the profile's downloads; the server owns the sweep decision. */
export function useSetDownloadPinned() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({ jobId, pinned }: { jobId: string; pinned: boolean }) => await reelvault.downloads.pin(jobId, pinned),
		onSuccess: async (result) => {
			toast.success(result.pinned ? m.toast_download_pinned() : m.toast_download_unpinned());
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: downloadKeys.listAll() }),
				queryClient.invalidateQueries({ queryKey: downloadKeys.autoDeletePreview() }),
			]);
		},
		onError: (error) => {
			toastError(m.toast_download_pin_failed(), error, m.toast_plugins_unexpected_error());
		},
	});
}

/**
 * Server-owned FIFO plan for a series; nothing is queued by reading it. Callers pass `enabled: false` while the
 * server reports downloads as off, because the plan endpoint refuses every request then.
 */
export function useSmartDownloadPlan(metadataId: string, limit?: number, enabled = true) {
	return useQuery({
		queryKey: downloadKeys.smartPlan(metadataId, limit),
		queryFn: () => reelvault.downloads.getSmartPlan({ metadataId, ...(limit === undefined ? {} : { count: limit }) }),
		enabled: enabled && metadataId.length > 0,
		staleTime: 0,
	});
}

/** Queues the server's planned window; each episode's outcome comes back in `results`. */
export function useQueueSmartDownloads() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (payload: Omit<SmartDownloadBody, "scope" | "dryRun">) => await reelvault.downloads.queueSmart(payload),
		onSuccess: async ({ summary }) => {
			toast.success(m.toast_downloads_smart_queued({ count: summary.ok }));
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: downloadKeys.listAll() }),
				queryClient.invalidateQueries({ queryKey: downloadKeys.smartPlanAll() }),
			]);
		},
		onError: (error) => {
			toastError(m.toast_downloads_smart_failed(), error, m.toast_plugins_unexpected_error());
		},
	});
}

/** Sends the selection to the server's bulk endpoint in chunks of 50, keeping the per-id outcomes. */
export function useDownloadBulkAction() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({ jobIds, action }: { jobIds: readonly string[]; action: DownloadBulkAction }) => {
			const results: DownloadItemResult[] = [];
			for (const chunk of chunkDownloadIds(jobIds)) {
				const ids = [...chunk];
				let response: BulkResult;
				if (action === "cancel") response = await reelvault.downloads.bulkCancel(ids);
				else if (action === "retry") response = await reelvault.downloads.bulkRetry(ids);
				else response = await reelvault.downloads.bulkDelete(ids);
				results.push(...response.results);
			}

			return summarizeBulkResults(results);
		},
		onSuccess: async (result, { action }) => {
			toast.success(
				m.toast_downloads_bulk_done({
					count: result.succeeded.length,
					failed: result.failed.length,
				}),
			);
			if (result.failures.length > 0) {
				// The code→message catalog is ~20 KB br: load it only when a bulk action actually fails.
				const reasons = [
					...new Set(await Promise.all(result.failures.map((failure) => lazyTranslateCode(failure.code, m.downloads_bulk_failed())))),
				];
				toast.error(m.toast_downloads_bulk_partial({ failed: result.failed.length, reasons: reasons.slice(0, 3).join("; ") }));
			}
			if (action === "delete") {
				for (const jobId of result.succeeded) queryClient.removeQueries({ queryKey: downloadKeys.status(jobId) });
			}

			await queryClient.invalidateQueries({ queryKey: downloadKeys.listAll() });
		},
		onError: (error) => {
			toastError(m.toast_downloads_bulk_failed(), error, m.toast_plugins_unexpected_error());
		},
	});
}

/**
 * Queues every episode of a season. A season larger than the free storage is refused with its numbers, and the
 * dialog asks before it is queued anyway (`force`), so that refusal is not reported as an error here.
 */
export function useQueueSeasonDownload() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (payload: { seasonId: string; quality: DownloadQuality; force?: boolean }) => {
			return await reelvault.downloads.queueSeason(payload);
		},
		onSuccess: async ({ summary }) => {
			toast.success(m.toast_download_season_queued({ count: summary.ok }));
			await queryClient.invalidateQueries({ queryKey: downloadKeys.listAll() });
		},
		onError: (error) => {
			if (error instanceof ReelVaultError && error.code === "downloads.season_exceeds_quota") return;

			toastError(m.toast_download_season_failed(), error, m.toast_plugins_unexpected_error());
		},
	});
}

export function getDownloadFileUrl(jobId: string): string {
	return reelvault.downloads.getFileUrl(jobId);
}

export interface AdminDownloadJobsParams {
	page: number;
	status?: "pending" | "processing" | "completed" | "failed" | "cancelled";
}

export const adminDownloadJobsQueryOptions = (params: AdminDownloadJobsParams) => ({
	queryKey: downloadKeys.adminJobs(params),
	queryFn: () => reelvault.admin.workers.listDownloadJobs(params),
});

/** One page of every user's download jobs, optionally narrowed to one status. */
export function useAdminDownloadJobs(params: AdminDownloadJobsParams) {
	const connected = useRealtimeConnected();

	return useQuery({
		...adminDownloadJobsQueryOptions(params),
		placeholderData: keepPreviousData,
		// Realtime download events drive the refresh; this interval is only a
		// slow safety net after repeated fetch failures, never a steady poll,
		// and only while disconnected — while connected the events refetch.
		refetchInterval: pollWhile({
			enabled: !connected,
			isActive: () => false,
			activeMs: 30_000,
			stopAfterFailures: 3,
			failureMs: 30_000,
		}),
	});
}

export function useAdminDeleteDownloadJob() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (jobId: string) => {
			return await reelvault.admin.workers.deleteDownloadJob(jobId);
		},
		onError: (error) => {
			toastError(m.admin_downloads_failed_to_delete(), error, m.toast_plugins_unexpected_error());
		},
		onSuccess: async (_, jobId) => {
			await queryClient.invalidateQueries({ queryKey: downloadKeys.adminJobs() });
			queryClient.removeQueries({ queryKey: downloadKeys.status(jobId) });
		},
	});
}
