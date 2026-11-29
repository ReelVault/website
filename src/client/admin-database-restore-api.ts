import type { AdminDatabaseRestoreResponse } from "@reelvault/sdk";
import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import { apiFetcher, getReelVaultApiUrl } from "./client";

/** The local restore contract adds a manifest and a path-remap plan the SDK does not know yet. */
export interface LibraryPathMapping {
	from: string;
	to: string;
}

export interface RestoreOptions {
	force?: boolean | undefined;
	pathRemap?: LibraryPathMapping[] | undefined;
}

export interface RestorePreview {
	fileName: string;
	manifestStatus: "valid" | "legacy";
	backup: {
		fileName: string;
		sizeBytes: number;
		createdAt: string;
		serverVersion: string;
		schemaVersion: string | null;
		migrationTags: string[];
	};
	tables: Array<{ table: string; rows: number }>;
	migration: {
		direction: "upgrade" | "downgrade" | "same";
		backupApplied: number;
		liveApplied: number;
		liveTotal: number;
		pendingAfterRestore: number;
		backupTags: string[];
	};
	activeStreams: number;
	blockedByStreams: boolean;
	diskSpace: { requiredBytes: number; availableBytes: number; sufficient: boolean };
	pathRemap: {
		mappings: LibraryPathMapping[];
		rewrites: { libraryPaths: number; mediaFiles: number };
		unmappedRoots: string[];
	};
}

/**
 * `/admin/database/restore` and its preview are not SDK resources yet. The SDK
 * transport and response type are reused; these are the local request bindings.
 */
class AdminDatabaseRestoreResource extends BaseResource {
	preview(fileName: string, options: RestoreOptions = {}): Promise<RestorePreview> {
		return this._post<RestorePreview>("/admin/database/restore/preview", { body: JSON.stringify({ fileName, ...options }) });
	}

	restore(fileName: string, options: RestoreOptions = {}): Promise<AdminDatabaseRestoreResponse> {
		return this._post<AdminDatabaseRestoreResponse>("/admin/database/restore", { body: JSON.stringify({ fileName, ...options }) });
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

const resource = new AdminDatabaseRestoreResource(config);

export const adminDatabaseRestoreApi = {
	preview: (fileName: string, options?: RestoreOptions) => resource.preview(fileName, options),
	restore: (fileName: string, options?: RestoreOptions) => resource.restore(fileName, options),
};
