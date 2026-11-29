import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import type { DownloadJob, DownloadQuota, DownloadStatus } from "@reelvault/sdk/common";
import { apiFetcher, getReelVaultApiUrl } from "./client";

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

/** `/downloads` is an SDK resource, but its page parameters are not. Only the thin binding is local. */
export const downloadsApi = {
	list: (params: DownloadsListParams = {}) => resource.list(params),
};
