import type { PaginatedResponse } from "@reelvault/sdk";
import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import { apiFetcher, getReelVaultApiUrl } from "./client";

/** The curation endpoints are not SDK resources yet; only the local binding lives here. */
export type CurationReason = "recognition_failed" | "type_mismatch" | "no_metadata_match" | "probe_failed";
export type CurationStatus = "active" | "ignored" | "all";

export interface CurationFinding {
	libraryId: string;
	filePath: string;
	fileName: string;
	reason: CurationReason;
	status: "active" | "ignored";
	blocked: boolean;
}

export interface CurationFindingsQuery {
	page?: number | undefined;
	limit?: number | undefined;
	libraryId?: string | undefined;
	status?: CurationStatus | undefined;
	reason?: CurationReason | undefined;
	q?: string | undefined;
	blocked?: boolean | undefined;
}

export interface CurationItemResult {
	id: string;
	ok: boolean;
	code?: string;
	mediaFileId?: string | null;
}

export interface CurationMatchBody {
	libraryId: string;
	metadataId: string;
	filePaths: string[];
	dryRun?: boolean | undefined;
}

export interface CurationBlockBody {
	libraryId: string;
	paths: string[];
	blocked: boolean;
	dryRun?: boolean | undefined;
}

export interface CurationImportBody {
	libraryId: string;
	filePath: string;
	metadataId?: string | undefined;
	title?: string | undefined;
}

export interface CurationImportResult {
	metadataId: string;
	mediaFileId: string | null;
	created: boolean;
}

class AdminCurationResource extends BaseResource {
	findings(query: CurationFindingsQuery): Promise<PaginatedResponse<CurationFinding>> {
		return this._get<PaginatedResponse<CurationFinding>>("/admin/curation/findings", { query });
	}

	match(body: CurationMatchBody): Promise<{ metadataId: string; results: CurationItemResult[] }> {
		return this._post<{ metadataId: string; results: CurationItemResult[] }>("/admin/curation/findings/match", {
			body: JSON.stringify(body),
		});
	}

	block(body: CurationBlockBody): Promise<{ results: CurationItemResult[]; changedPaths: string[] }> {
		return this._post<{ results: CurationItemResult[]; changedPaths: string[] }>("/admin/curation/block", {
			body: JSON.stringify(body),
		});
	}

	importFinding(body: CurationImportBody): Promise<CurationImportResult> {
		return this._post<CurationImportResult>("/admin/curation/import", { body: JSON.stringify(body) });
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

const resource = new AdminCurationResource(config);

export const adminCurationApi = {
	findings: (query: CurationFindingsQuery) => resource.findings(query),
	match: (body: CurationMatchBody) => resource.match(body),
	block: (body: CurationBlockBody) => resource.block(body),
	importFinding: (body: CurationImportBody) => resource.importFinding(body),
};
