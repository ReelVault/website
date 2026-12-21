import { HttpClient } from "@reelvault/sdk/client";
import type { AdminDatabaseRestorePreview, AdminDatabaseRestoreRequest, LibraryPathMapping, SuccessResponse } from "@reelvault/sdk/common";

import { isRecord } from "@/utils/type-guards";

import { apiFetcher, getReelVaultApiUrl, withPlaybackProgressKeepalive } from "./client";

/**
 * Typed local extensions for server routes not in the published SDK package
 * yet. They use the same transport configuration as `reelvault` (credentials,
 * no-cache reads, 401 redirect, retry count and timeout), so behavior stays
 * identical until these shapes move into the SDK.
 */
const localHttp = new HttpClient({
	baseUrl: () => getReelVaultApiUrl(),
	fetcher: apiFetcher,
	defaultHeaders: {},
	requestInterceptors: [withPlaybackProgressKeepalive],
	responseInterceptors: [],
	enableRetry: true,
	maxRetries: 1,
	timeout: 60_000,
	credentials: "include",
	maxTokenRefreshAttempts: 1,
});

interface LocalRequestOptions {
	signal?: AbortSignal | undefined;
	timeoutMs?: number | undefined;
}

function requestOptions(options: LocalRequestOptions | undefined): {
	signal?: AbortSignal | undefined;
	timeout?: number | undefined;
} {
	return {
		...(options?.signal ? { signal: options.signal } : {}),
		...(options?.timeoutMs !== undefined ? { timeout: options.timeoutMs } : {}),
	};
}

function jsonHeaders(token: string | undefined): Record<string, string> | undefined {
	return token ? { "x-setup-token": token } : undefined;
}

/** DTO of one labeled setup LAN endpoint (`POST /setup` state exposes it as optional additive data). */
export interface SetupLanEndpoint {
	url: string;
	address: string;
	family: "IPv4" | "IPv6";
	interface: string;
	label: string;
}

/** `DELETE /admin/users/:id?dryRun=true` and `DELETE .../profiles/:profileId?dryRun=true`. */
export interface AdminDeleteImpact {
	dryRun: true;
	profiles: number;
	sessions: number;
	files: number;
	pluginRefusals: number;
}

/** `GET /admin/database/restore-result` — one-time terminal restore outcome after restart. */
export interface AdminRestoreResultNotice {
	fileName: string;
	outcome: "completed" | "failed";
	reverted: boolean;
	fingerprintMismatch: boolean;
	operationId: string;
	preRestoreBackup: string | null;
	completedAt: string;
	durationMs: number | null;
	acknowledged: boolean;
}

/** `GET /admin/settings/reset-notice` — keys reset to defaults after a rollback. */
export interface AdminSettingsResetNotice {
	resetKeys: string[];
	detectedAt: string;
}

/** Setup restore preview extends the admin preview with the server's secret fingerprint facts. */
export type SetupRestorePreview = AdminDatabaseRestorePreview & {
	secretFingerprintMismatch: boolean;
	missingSecretFingerprint: boolean;
	confirmToken: string;
	expiresAt: string;
	operationId: string;
};

export interface SetupRestorePreviewInput extends Omit<AdminDatabaseRestoreRequest, "dryRun" | "confirmToken"> {
	pathRemap?: LibraryPathMapping[] | undefined;
}

export interface SetupRestoreQueuedResponse {
	success: boolean;
	restarting: boolean;
	restoredFrom: string;
	preRestoreBackup: string;
	manifestStatus: "valid" | "legacy";
}

/** Optional hashed declaration scope of `GET /admin/plugins/:pluginId/grant`. */
export interface PluginGrantScopeFact {
	hosts: string[];
	quotas: Record<string, number>;
	routes: Array<{ method: string; path: string; access: string }>;
	providers: Array<{ id: string; kind: string }>;
	operations: Array<{ id: string; phase: string; priority?: number }>;
	csp: Record<string, string[]>;
}

/** Validates the optional labeled endpoints; an older server omitting it yields an empty list. */
export function readSetupLanEndpoints(value: unknown): SetupLanEndpoint[] {
	if (!(isRecord(value) && Array.isArray(value.lanEndpoints))) return [];

	const endpoints: SetupLanEndpoint[] = [];
	for (const entry of value.lanEndpoints) {
		if (!isRecord(entry)) continue;
		const { url, address, family, interface: interfaceName, label } = entry;
		if (
			typeof url !== "string" ||
			typeof address !== "string" ||
			(family !== "IPv4" && family !== "IPv6") ||
			typeof interfaceName !== "string" ||
			typeof label !== "string"
		) {
			continue;
		}
		endpoints.push({ url, address, family, interface: interfaceName, label });
	}

	return endpoints;
}

function stringArray(value: unknown): string[] | undefined {
	if (!(Array.isArray(value) && value.every((entry) => typeof entry === "string"))) return undefined;

	return [...value];
}

function numberRecord(value: unknown): Record<string, number> | undefined {
	if (!isRecord(value)) return undefined;
	const record: Record<string, number> = {};
	for (const [key, entry] of Object.entries(value)) {
		if (typeof entry !== "number") return undefined;
		record[key] = entry;
	}

	return record;
}

function scopeRoutes(value: unknown): PluginGrantScopeFact["routes"] | undefined {
	if (!Array.isArray(value)) return undefined;
	const routes: PluginGrantScopeFact["routes"] = [];
	for (const entry of value) {
		if (!isRecord(entry) || typeof entry.method !== "string" || typeof entry.path !== "string" || typeof entry.access !== "string") {
			return undefined;
		}
		routes.push({ method: entry.method, path: entry.path, access: entry.access });
	}

	return routes;
}

function scopeProviders(value: unknown): PluginGrantScopeFact["providers"] | undefined {
	if (!Array.isArray(value)) return undefined;
	const providers: PluginGrantScopeFact["providers"] = [];
	for (const entry of value) {
		if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.kind !== "string") return undefined;
		providers.push({ id: entry.id, kind: entry.kind });
	}

	return providers;
}

function scopeOperations(value: unknown): PluginGrantScopeFact["operations"] | undefined {
	if (!Array.isArray(value)) return undefined;
	const operations: PluginGrantScopeFact["operations"] = [];
	for (const entry of value) {
		if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.phase !== "string") return undefined;
		if (entry.priority !== undefined && typeof entry.priority !== "number") return undefined;
		operations.push({ id: entry.id, phase: entry.phase, ...(entry.priority === undefined ? {} : { priority: entry.priority }) });
	}

	return operations;
}

function scopeCsp(value: unknown): Record<string, string[]> | undefined {
	if (!isRecord(value)) return undefined;
	const csp: Record<string, string[]> = {};
	for (const [key, entry] of Object.entries(value)) {
		const values = stringArray(entry);
		if (values === undefined) return undefined;
		csp[key] = values;
	}

	return csp;
}

/** Reads the optional grant scope; a server that does not emit `scope` yields undefined. */
export function readPluginGrantScope(grant: unknown): PluginGrantScopeFact | undefined {
	if (!(isRecord(grant) && isRecord(grant.scope))) return undefined;
	const scope = grant.scope;
	const hosts = stringArray(scope.hosts);
	const quotas = numberRecord(scope.quotas);
	const routes = scopeRoutes(scope.routes);
	const providers = scopeProviders(scope.providers);
	const operations = scopeOperations(scope.operations);
	const csp = scopeCsp(scope.csp);
	if (
		hosts === undefined ||
		quotas === undefined ||
		routes === undefined ||
		providers === undefined ||
		operations === undefined ||
		csp === undefined
	) {
		return undefined;
	}

	return { hosts, quotas, routes, providers, operations, csp };
}

/** Raw local-extension endpoints; exposed as one object so tests can mock/inspect it. */
export const localApi = {
	previewSetupRestore: (body: SetupRestorePreviewInput, setupToken: string, options?: LocalRequestOptions) =>
		localHttp.request<SetupRestorePreview>({
			method: "POST",
			path: "/setup/restore",
			headers: jsonHeaders(setupToken.trim()),
			body: JSON.stringify({
				fileName: body.fileName,
				...(body.force !== undefined ? { force: body.force } : {}),
				...(body.pathRemap && body.pathRemap.length > 0 ? { pathRemap: body.pathRemap } : {}),
				dryRun: true,
			}),
			...requestOptions(options),
		}),
	confirmSetupRestore: (body: SetupRestorePreviewInput & { confirmToken: string }, setupToken: string, options?: LocalRequestOptions) =>
		localHttp.request<SetupRestoreQueuedResponse>({
			method: "POST",
			path: "/setup/restore",
			headers: jsonHeaders(setupToken.trim()),
			body: JSON.stringify({
				fileName: body.fileName,
				...(body.force !== undefined ? { force: body.force } : {}),
				...(body.pathRemap && body.pathRemap.length > 0 ? { pathRemap: body.pathRemap } : {}),
				dryRun: false,
				confirmToken: body.confirmToken,
			}),
			...requestOptions(options),
		}),
	getRestoreResult: (options?: LocalRequestOptions) =>
		localHttp.request<AdminRestoreResultNotice>({
			method: "GET",
			path: "/admin/database/restore-result",
			...requestOptions(options),
		}),
	acknowledgeRestoreResult: (options?: LocalRequestOptions) =>
		localHttp.request<SuccessResponse>({
			method: "DELETE",
			path: "/admin/database/restore-result",
			...requestOptions(options),
		}),
	getSettingsResetNotice: (options?: LocalRequestOptions) =>
		localHttp.request<AdminSettingsResetNotice>({
			method: "GET",
			path: "/admin/settings/reset-notice",
			...requestOptions(options),
		}),
	acknowledgeSettingsResetNotice: (options?: LocalRequestOptions) =>
		localHttp.request<SuccessResponse>({
			method: "DELETE",
			path: "/admin/settings/reset-notice",
			...requestOptions(options),
		}),
	previewDeleteUser: (userId: string, options?: LocalRequestOptions) =>
		localHttp.request<AdminDeleteImpact>({
			method: "DELETE",
			path: `/admin/users/${encodeURIComponent(userId)}`,
			query: { dryRun: true },
			...requestOptions(options),
		}),
	previewDeleteProfile: (userId: string, profileId: string, options?: LocalRequestOptions) =>
		localHttp.request<AdminDeleteImpact>({
			method: "DELETE",
			path: `/admin/users/${encodeURIComponent(userId)}/profiles/${encodeURIComponent(profileId)}`,
			query: { dryRun: true },
			...requestOptions(options),
		}),
};
