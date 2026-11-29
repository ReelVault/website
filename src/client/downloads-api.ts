import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import type { DownloadJob, DownloadQuota, DownloadStatus } from "@reelvault/sdk/common";
import { apiFetcher, getReelVaultApiUrl } from "./client";

export type DownloadQuality = "original" | "1080p-high" | "720p-mobile" | "480p-low";
export type DownloadBulkAction = "cancel" | "retry" | "delete";

/** The list composes pin and display fields into the SDK job, so the SDK DTO alone is not enough. */
export type PinnedDownloadJob = DownloadJob & {
	pinned: boolean;
	type: "movie" | "series";
	mediaType: "movie" | "tv_show" | null;
	title: string;
	seasonNumber: number | null;
	episodeNumber: number | null;
	episodeTitle: string | null;
};

export interface DownloadsListResponse {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
	hasMore: boolean;
	data: PinnedDownloadJob[];
	quota: DownloadQuota;
}

export interface DownloadsListParams {
	page?: number;
	limit?: number;
	status?: DownloadStatus | "all";
	type?: "series" | "movie" | "all";
	sortBy?: "createdAt" | "title" | "size" | "status" | "fileName";
	sortOrder?: "asc" | "desc";
	q?: string;
}

export interface AutoDeletePreview {
	count: number;
	retentionDays: number;
}

export interface PinDownloadResult {
	success: true;
	pinned: boolean;
}

export interface BulkResultItem {
	id: string;
	ok: boolean;
	code?: string;
}

export interface BulkDownloadsResponse {
	results: BulkResultItem[];
}

export interface SmartDownloadEpisode {
	episodeId: string;
	mediaFileId: string;
	seasonNumber: number;
	episodeNumber: number;
}

/** The server owns the FIFO selection and the order of `queue`. */
export interface SmartDownloadPlan {
	metadataId: string;
	total: number;
	downloaded: number;
	remaining: number;
	progress: string;
	queue: SmartDownloadEpisode[];
}

export interface SmartDownloadRequest {
	metadataId: string;
	quality?: DownloadQuality;
	limit?: number;
}

export interface SmartDownloadQueueResponse {
	plan: SmartDownloadPlan;
	results: BulkResultItem[];
}

/** Every filter and page option is sent to the server; the browser never slices a full response. */
export function downloadListQuery(params: DownloadsListParams): Record<string, string | number> {
	const query: Record<string, string | number> = {};

	if (params.page !== undefined) query.page = params.page;
	if (params.limit !== undefined) query.limit = params.limit;
	if (params.status !== undefined && params.status !== "all") query.status = params.status;
	if (params.type !== undefined && params.type !== "all") query.type = params.type;
	if (params.sortBy !== undefined) query.sortBy = params.sortBy;
	if (params.sortOrder !== undefined) query.sortOrder = params.sortOrder;
	if (params.q !== undefined && params.q.trim() !== "") query.q = params.q;

	return query;
}

export const DOWNLOADS_BULK_LIMIT = 50;

/** Splits a selection into the maximum number of ids one bulk request accepts. */
export function chunkDownloadIds(jobIds: readonly string[], size = DOWNLOADS_BULK_LIMIT): string[][] {
	const chunks: string[][] = [];
	for (let index = 0; index < jobIds.length; index += size) chunks.push(jobIds.slice(index, index + size));

	return chunks;
}

class DownloadsResource extends BaseResource {
	list(params: DownloadsListParams = {}): Promise<DownloadsListResponse> {
		return this._get<DownloadsListResponse>("/downloads", { query: downloadListQuery(params), skipCache: true });
	}

	previewAutoDelete(): Promise<AutoDeletePreview> {
		return this._get<AutoDeletePreview>("/downloads/auto-delete/preview", { skipCache: true });
	}

	setPinned(jobId: string, pinned: boolean): Promise<PinDownloadResult> {
		return this._put<PinDownloadResult>(`/downloads/${encodeURIComponent(jobId)}/pin`, { body: { pinned } });
	}

	bulk(action: DownloadBulkAction, jobIds: readonly string[]): Promise<BulkDownloadsResponse> {
		return this._post<BulkDownloadsResponse>("/downloads/bulk", { body: { action, jobIds } });
	}

	smartPlan(metadataId: string, limit?: number): Promise<SmartDownloadPlan> {
		return this._get<SmartDownloadPlan>(`/downloads/smart/${encodeURIComponent(metadataId)}/plan`, {
			query: limit === undefined ? undefined : { limit },
			skipCache: true,
		});
	}

	queueSmart(body: SmartDownloadRequest): Promise<SmartDownloadQueueResponse> {
		return this._post<SmartDownloadQueueResponse>("/downloads/smart", { body });
	}
}

const config: ResourceConfig = {
	baseUrl: () => getReelVaultApiUrl(),
	credentials: "include",
	fetcher: apiFetcher,
	maxRetries: 1,
	defaultHeaders: {},
	requestInterceptors: [],
	responseInterceptors: [],
	enableRetry: true,
	timeout: 30_000,
};

const resource = new DownloadsResource(config);

/** These download endpoints have no SDK client method yet; only the thin bindings are local. */
export const downloadsApi = {
	list: (params: DownloadsListParams = {}) => resource.list(params),
	previewAutoDelete: () => resource.previewAutoDelete(),
	setPinned: (jobId: string, pinned: boolean) => resource.setPinned(jobId, pinned),
	bulk: (action: DownloadBulkAction, jobIds: readonly string[]) => resource.bulk(action, jobIds),
	smartPlan: (metadataId: string, limit?: number) => resource.smartPlan(metadataId, limit),
	queueSmart: (body: SmartDownloadRequest) => resource.queueSmart(body),
};
