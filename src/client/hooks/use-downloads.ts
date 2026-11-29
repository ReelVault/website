import type { DownloadJob } from "@reelvault/sdk";
import { ReelVaultError } from "@reelvault/sdk/client";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { translateCode } from "@/utils/translate-error";
import { toastError } from "../../utils/toast-utils";
import { reelvault } from "../client";
import {
	type BulkResultItem,
	chunkDownloadIds,
	type DownloadQuality,
	type DownloadsListParams,
	downloadsApi,
	type PinnedDownloadJob,
	type SmartDownloadRequest,
} from "../downloads-api";
import { type DownloadBatchAction, runDownloadBatch, summarizeBulkResults } from "../utils/download-batch";
import { pollWhile } from "../utils/poll-while";
import { downloadKeys } from "../utils/query-keys";

export type { DownloadQuality } from "../downloads-api";

export const userDownloadsQueryOptions = (params: DownloadsListParams = {}) => ({
	queryKey: Object.keys(params).length > 0 ? downloadKeys.listParams(params) : downloadKeys.list(),
	queryFn: () => downloadsApi.list(params),
});

export function useUserDownloads(params: DownloadsListParams = {}) {
	return useQuery({
		...userDownloadsQueryOptions(params),
		select: (response): PinnedDownloadJob[] => response.data,
		placeholderData: keepPreviousData,
		refetchInterval: pollWhile({
			isActive: (data) => data?.data.some((item) => item.status === "pending" || item.status === "processing") ?? false,
			activeMs: 1500,
			stopAfterFailures: 3,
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
			await queryClient.invalidateQueries({ queryKey: downloadKeys.list() });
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
		refetchInterval: (query) => {
			if (query.state.fetchFailureCount >= 3) return false;

			const data = query.state.data;
			if (!data) return false;

			if (data.status === "completed" || data.status === "failed" || data.status === "cancelled") return false;

			return 1500;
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
			await queryClient.invalidateQueries({ queryKey: downloadKeys.list() });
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
			await queryClient.invalidateQueries({ queryKey: downloadKeys.list() });
		},
	});
}

/** Read-only count of finished downloads the server's watched sweep would remove right now. */
export function useAutoDeletePreview() {
	return useQuery({
		queryKey: downloadKeys.autoDeletePreview(),
		queryFn: () => downloadsApi.previewAutoDelete(),
		staleTime: 0,
	});
}

/** Pins or unpins one of the profile's downloads; the server owns the sweep decision. */
export function useSetDownloadPinned() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({ jobId, pinned }: { jobId: string; pinned: boolean }) => await downloadsApi.setPinned(jobId, pinned),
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

/** Server-owned FIFO plan for a series; nothing is queued by reading it. */
export function useSmartDownloadPlan(metadataId: string, limit?: number) {
	return useQuery({
		queryKey: downloadKeys.smartPlan(metadataId, limit),
		queryFn: () => downloadsApi.smartPlan(metadataId, limit),
		enabled: metadataId.length > 0,
		staleTime: 0,
	});
}

/** Queues the server's planned window; each episode's outcome comes back in `results`. */
export function useQueueSmartDownloads() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (payload: SmartDownloadRequest) => await downloadsApi.queueSmart(payload),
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

/** Cancels one active download; the server removes its partial file. */
export function useCancelDownload() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (jobId: string) => reelvault.downloads.cancel(jobId),
		onError: (error) => {
			toastError(m.toast_download_delete_failed(), error, m.toast_plugins_unexpected_error());
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: downloadKeys.listAll() });
		},
	});
}

/**
 * Sends the selection to the server's bulk endpoint in chunks of 50, keeping the per-id outcomes.
 * Only a missing endpoint (older server) falls back to bounded per-item calls.
 */
export function useDownloadBatchAction() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			jobIds,
			action,
			concurrency,
		}: {
			jobIds: readonly string[];
			action: DownloadBatchAction;
			concurrency?: number;
		}) => {
			try {
				const results: BulkResultItem[] = [];
				for (const chunk of chunkDownloadIds(jobIds)) {
					const response = await downloadsApi.bulk(action, chunk);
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
				const reasons = [...new Set(result.failures.map((failure) => translateCode(failure.code, m.downloads_bulk_failed())))];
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
			await queryClient.invalidateQueries({ queryKey: downloadKeys.list() });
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

/** One page of every user's download jobs, optionally narrowed to one status. */
export function useAdminDownloadJobs(params: { page: number; status?: "pending" | "processing" | "completed" | "failed" | "cancelled" }) {
	return useQuery({
		queryKey: downloadKeys.adminJobs(params),
		queryFn: () => reelvault.admin.getDownloadJobs(params),
		placeholderData: keepPreviousData,
		refetchInterval: pollWhile({
			isActive: (data) => data?.data.some((item) => item.status === "pending" || item.status === "processing") ?? false,
			activeMs: 1500,
			stopAfterFailures: 3,
		}),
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
