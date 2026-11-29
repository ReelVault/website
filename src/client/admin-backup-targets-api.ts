import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import { apiFetcher, getReelVaultApiUrl } from "./client";

interface TargetBase {
	id: string;
	enabled: boolean;
	retentionCount: number;
}

export type BackupTarget =
	| (TargetBase & { type: "local"; dir: string })
	| (TargetBase & {
			type: "s3";
			endpoint: string;
			bucket: string;
			region: string;
			accessKeyId: string;
			secretAccessKey: string;
			prefix: string;
			pathStyle: boolean;
	  })
	| (TargetBase & {
			type: "sftp";
			host: string;
			port: number;
			username: string;
			privateKeyPath: string;
			remoteDir: string;
			knownHostsPath: string;
	  });

export type BackupTargetType = BackupTarget["type"];

export interface BackupTargetStatus {
	lastSuccessAt: string | null;
	lastFailureAt: string | null;
	lastErrorCode: string | null;
	ageMs: number | null;
}

export interface BackupTargetView {
	target: BackupTarget;
	status: BackupTargetStatus;
}

export interface BackupTargetResult {
	id: string;
	ok: boolean;
	code: string | null;
	fileName: string | null;
}

/** `/admin/backups/targets` is not an SDK resource yet; the SDK transport is reused. */
class AdminBackupTargetsResource extends BaseResource {
	list(): Promise<BackupTargetView[]> {
		return this._get<BackupTargetView[]>("/admin/backups/targets", { skipCache: true });
	}

	test(id: string): Promise<BackupTargetResult> {
		return this._post<BackupTargetResult>(`/admin/backups/targets/${encodeURIComponent(id)}/test`);
	}

	run(id: string): Promise<BackupTargetResult> {
		return this._post<BackupTargetResult>(`/admin/backups/targets/${encodeURIComponent(id)}/run`);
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

const resource = new AdminBackupTargetsResource(config);

export const adminBackupTargetsApi = {
	list: () => resource.list(),
	test: (id: string) => resource.test(id),
	run: (id: string) => resource.run(id),
};
