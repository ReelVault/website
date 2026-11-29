import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import { apiFetcher, getReelVaultApiUrl } from "./client";

/** Counts shared by the read-only preview and the applied transfer. */
export interface ProgressTransferCounts {
	progressCopied: number;
	progressUpdated: number;
	progressSkipped: number;
	historyCopied: number;
	historyUpdated: number;
	historySkipped: number;
	sourceProgressDeleted: number;
	sourceHistoryDeleted: number;
}

export type ProgressTransferMode = "copy" | "move";

export interface ProgressTransferBody {
	sourceProfileId: string;
	targetProfileId: string;
	metadataId: string;
	mode: ProgressTransferMode;
}

interface ProgressTransferOutcome {
	sourceProfileId: string;
	targetProfileId: string;
	metadataId: string;
	mode: ProgressTransferMode;
	counts: ProgressTransferCounts;
}

export interface ProgressTransferPreview extends ProgressTransferOutcome {
	collisionRule: "newest_watched_at_wins";
	dryRun: true;
}

export interface ProgressTransferResult extends ProgressTransferOutcome {
	collisionRule: "newest_watched_at_wins";
	applied: true;
}

/**
 * The progress-transfer endpoints are not SDK resources yet. The transport is
 * the SDK's; only the two local bindings and their contracts live here.
 */
class AdminProgressTransferResource extends BaseResource {
	preview(userId: string, body: ProgressTransferBody): Promise<ProgressTransferPreview> {
		return this._post<ProgressTransferPreview>(`/admin/users/${encodeURIComponent(userId)}/profiles/progress-transfer/preview`, {
			body: JSON.stringify(body),
		});
	}

	transfer(userId: string, body: ProgressTransferBody): Promise<ProgressTransferResult> {
		return this._post<ProgressTransferResult>(`/admin/users/${encodeURIComponent(userId)}/profiles/progress-transfer`, {
			body: JSON.stringify(body),
		});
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

const resource = new AdminProgressTransferResource(config);

export const adminProgressTransferApi = {
	preview: (userId: string, body: ProgressTransferBody) => resource.preview(userId, body),
	transfer: (userId: string, body: ProgressTransferBody) => resource.transfer(userId, body),
};
