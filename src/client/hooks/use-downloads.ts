import type { DownloadJob } from "@reelvault/sdk";
import type { DownloadBulkAction, DownloadItemResult, DownloadsListQuery, SmartDownloadBody } from "@reelvault/sdk/client";
import { ReelVaultError } from "@reelvault/sdk/client";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "../../utils/toast-utils";
import { lazyTranslateCode } from "../../utils/translate-error-lazy";
import { reelvault } from "../client";
import { chunkDownloadIds, runDownloadBatch, summarizeBulkResults } from "../utils/download-batch";
import { downloadKeys } from "../utils/query-keys";

export type DownloadQuality = "original" | "1080p-high" | "720p-mobile" | "480p-low";

/** UI filters include an all sentinel; the server only accepts concrete values. */
export type DownloadsListParams = Omit<DownloadsListQuery, "status" | "type"> & {
	status?: DownloadsListQuery["status"] | "all";
	type?: DownloadsListQuery["type"] | "all";
};

/** First-render list params of the user downloads page; loaders prefetch exactly this. */
export const defaultDownloadsListParams: DownloadsListParams = {
	page: 1,
	limit: 25,
	sortBy: "createdAt",
	sortOrder: "desc",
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

export function useUserDownloads(params: DownloadsListParams = {}) {
	return useQuery({
		...userDownloadsQueryOptions(params),
		select: (response) => response.data,
		placeholderData: keepPreviousData,
		// Realtime download events drive the refresh; this interval is only a
		// slow safety net after repeated fetch failures, never a steady poll.
		refetchInterval: (query) => {
			if (query.state.fetchFailureCount >= 3) return false;
			if (query.state.fetchFailureCount >= 2) return 30_000;

			return false;
		},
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

/** Storage the finished downloads use against the profile's limit. */
export function useUserDownloadQuota() {
	return useQuery({
		...userDownloadsQueryOptions(),
		select: (response) => response.quota,
	});
}

export function usePrepareDownload() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (payload: { mediaFileId: string; quality?: DownloadQuality }) => {
			return await reelvault.downloads.prepare({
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
	return useQuery<DownloadJob | null>({
		queryKey: downloadKeys.status(jobId),
		queryFn: async () => {
			if (!jobId) return null;

			return await reelvault.downloads.getStatus(jobId);
		},
		enabled: Boolean(jobId),
		// Realtime download events drive the refresh; this interval is only a
		// slow safety net after repeated fetch failures, never a steady poll.
		refetchInterval: (query) => {
			if (query.state.fetchFailureCount >= 3) return false;
			if (query.state.fetchFailureCount >= 2) return 30_000;

			return false;
		},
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
			return await reelvault.downloads.remove(jobId);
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
		queryFn: () => reelvault.downloads.getSmartPlan(metadataId, limit === undefined ? undefined : { limit }),
		enabled: enabled && metadataId.length > 0,
		staleTime: 0,
	});
}

/** Queues the server's planned window; each episode's outcome comes back in `results`. */
export function useQueueSmartDownloads() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (payload: Omit<SmartDownloadBody, "scope" | "dryRun">) => await reelvault.downloads.queueSmart(payload),
		onSuccess: async ({ results }) => {
			toast.success(m.toast_downloads_smart_queued({ count: results.filter((result) => result.ok).length }));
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

/**
 * Sends the selection to the server's bulk endpoint in chunks of 50, keeping the per-id outcomes.
 * Only a missing endpoint (older server) falls back to bounded per-item calls.
 */
export function useDownloadBulkAction() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			jobIds,
			action,
			concurrency,
		}: {
			jobIds: readonly string[];
			action: DownloadBulkAction;
			concurrency?: number;
		}) => {
			try {
				const results: DownloadItemResult[] = [];
				for (const chunk of chunkDownloadIds(jobIds)) {
					const response = await reelvault.downloads.bulk({ action, jobIds: [...chunk] });
					results.push(...response.results);
				}

				return summarizeBulkResults(results);
			} catch (error) {
				if (!(error instanceof ReelVaultError) || (error.status !== 404 && error.status !== 405)) throw error;

				return await runDownloadBatch(
					jobIds,
					action,
					async (jobId, itemAction) => {
						if (itemAction === "delete") await reelvault.downloads.remove(jobId);
						else if (itemAction === "retry") await reelvault.downloads.retry(jobId);
						else await reelvault.downloads.cancel(jobId);
					},
					concurrency,
				);
			}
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
		onSuccess: async ({ results }) => {
			toast.success(m.toast_download_season_queued({ count: results.filter((result) => result.ok).length }));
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
	queryFn: () => reelvault.admin.getDownloadJobs(params),
});

/** One page of every user's download jobs, optionally narrowed to one status. */
export function useAdminDownloadJobs(params: AdminDownloadJobsParams) {
	return useQuery({
		...adminDownloadJobsQueryOptions(params),
		placeholderData: keepPreviousData,
		// Realtime download events drive the refresh; this interval is only a
		// slow safety net after repeated fetch failures, never a steady poll.
		refetchInterval: (query) => {
			if (query.state.fetchFailureCount >= 3) return false;
			if (query.state.fetchFailureCount >= 2) return 30_000;

			return false;
		},
	});
}

export function useAdminDeleteDownloadJob() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (jobId: string) => {
			return await reelvault.admin.deleteDownloadJob(jobId);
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
