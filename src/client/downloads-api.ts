import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import type { DownloadJob, DownloadQuota, DownloadStatus } from "@reelvault/sdk/common";
import { apiFetcher, getReelVaultApiUrl } from "./client";

export type DownloadQuality = "original" | "1080p-high" | "720p-mobile" | "480p-low";

/** The list composes the pin flag into each SDK job, so the SDK DTO alone is not enough. */
export type PinnedDownloadJob = DownloadJob & { pinned: boolean };

export interface DownloadsListResponse {
	data: PinnedDownloadJob[];
	quota: DownloadQuota;
}

export interface DownloadsListParams {
	page?: number;
	limit?: number;
	status?: DownloadStatus | "all";
	type?: "series" | "movie" | "all";
	sortBy?: "createdAt" | "fileName" | "status";
	sortOrder?: "asc" | "desc";
}

export interface AutoDeletePreview {
	count: number;
}

export interface PinDownloadResult {
	success: true;
	pinned: boolean;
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
	results: Array<{ id: string; ok: boolean; code?: string }>;
}

/**
 * The list request carries the page, filters and order to the server. The browser never
 * paginates or sorts a full response itself.
 */
export function downloadListQuery(params: DownloadsListParams): Record<string, string | number> {
	const query: Record<string, string | number> = {};

	if (params.page !== undefined) query.page = params.page;
	if (params.limit !== undefined) query.limit = params.limit;
	if (params.status !== undefined && params.status !== "all") query.status = params.status;
	if (params.type !== undefined && params.type !== "all") query.type = params.type;
	if (params.sortBy !== undefined) query.sortBy = params.sortBy;
	if (params.sortOrder !== undefined) query.sortOrder = params.sortOrder;

	return query;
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
	smartPlan: (metadataId: string, limit?: number) => resource.smartPlan(metadataId, limit),
	queueSmart: (body: SmartDownloadRequest) => resource.queueSmart(body),
};
