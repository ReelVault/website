import type { BackupTarget, BackupTargetType } from "@/client/admin-backup-targets-api";

export const BACKUP_TARGETS_SETTING_KEY = "system.database.backupTargets";
export const REDACTED_SECRET = "***";

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export type TargetIssueCode =
	| "invalid_json"
	| "not_array"
	| "invalid_id"
	| "duplicate_id"
	| "invalid_common"
	| "invalid_local"
	| "invalid_s3"
	| "invalid_sftp"
	| "invalid_endpoint"
	| "redacted_secret";

export interface TargetIssue {
	code: TargetIssueCode;
	target: string;
}

export interface ParsedTargets {
	targets: BackupTarget[];
	issues: TargetIssue[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
	return typeof value === "string" && value.trim() !== "";
}

function isRetention(value: unknown): value is number {
	return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 100;
}

function isBooleanOrUndefined(value: unknown): value is boolean | undefined {
	return value === undefined || typeof value === "boolean";
}

function isRetentionOrUndefined(value: unknown): value is number | undefined {
	return value === undefined || isRetention(value);
}

function issue(code: TargetIssueCode, target: string): TargetIssue {
	return { code, target };
}

function validateTarget(value: unknown, index: number): { target?: BackupTarget; issues: TargetIssue[] } {
	const label = `#${index + 1}`;
	if (!isRecord(value)) return { issues: [issue("invalid_common", label)] };

	const id = isText(value.id) && ID_PATTERN.test(value.id) ? value.id : label;
	if (
		!(isText(value.id) && ID_PATTERN.test(value.id) && isBooleanOrUndefined(value.enabled) && isRetentionOrUndefined(value.retentionCount))
	) {
		return { issues: [issue("invalid_common", id)] };
	}

	const common = {
		id: value.id,
		enabled: value.enabled ?? true,
		retentionCount: value.retentionCount ?? 7,
	};

	if (value.type === "local") {
		if (!isText(value.dir)) return { issues: [issue("invalid_local", id)] };

		return { target: { ...common, type: "local", dir: value.dir }, issues: [] };
	}

	if (value.type === "s3") {
		if (
			!(
				isText(value.endpoint) &&
				isText(value.bucket) &&
				isText(value.region) &&
				isText(value.accessKeyId) &&
				isText(value.secretAccessKey) &&
				typeof value.prefix === "string" &&
				!value.prefix.includes("\\") &&
				(value.pathStyle === undefined || typeof value.pathStyle === "boolean")
			)
		) {
			return { issues: [issue("invalid_s3", id)] };
		}

		let endpoint: URL;
		try {
			endpoint = new URL(value.endpoint);
		} catch {
			return { issues: [issue("invalid_endpoint", id)] };
		}
		if ((endpoint.protocol !== "http:" && endpoint.protocol !== "https:") || endpoint.username || endpoint.password) {
			return { issues: [issue("invalid_endpoint", id)] };
		}
		if (value.secretAccessKey === REDACTED_SECRET) return { issues: [issue("redacted_secret", id)] };

		return {
			issues: [],
			target: {
				...common,
				type: "s3",
				endpoint: endpoint.href,
				bucket: value.bucket,
				region: value.region,
				accessKeyId: value.accessKeyId,
				secretAccessKey: value.secretAccessKey,
				prefix: value.prefix,
				pathStyle: value.pathStyle ?? true,
			},
		};
	}

	if (value.type === "sftp") {
		const port = value.port ?? 22;
		const knownHostsPath = value.knownHostsPath ?? "~/.ssh/known_hosts";
		if (
			!(
				isText(value.host) &&
				typeof port === "number" &&
				Number.isInteger(port) &&
				port >= 1 &&
				port <= 65_535 &&
				isText(value.username) &&
				isText(value.privateKeyPath) &&
				isText(value.remoteDir) &&
				isText(knownHostsPath)
			)
		) {
			return { issues: [issue("invalid_sftp", id)] };
		}

		return {
			issues: [],
			target: {
				...common,
				type: "sftp",
				host: value.host,
				port,
				username: value.username,
				privateKeyPath: value.privateKeyPath,
				remoteDir: value.remoteDir,
				knownHostsPath,
			},
		};
	}

	return { issues: [issue("invalid_common", id)] };
}

/** Validates the whole JSON document before it is sent to `PATCH /admin/settings`. */
export function parseTargetsJson(raw: string): ParsedTargets {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { targets: [], issues: [issue("invalid_json", "")] };
	}
	if (!Array.isArray(parsed)) return { targets: [], issues: [issue("not_array", "")] };

	const targets: BackupTarget[] = [];
	const issues: TargetIssue[] = [];
	const seen = new Set<string>();
	for (const [index, value] of parsed.entries()) {
		const result = validateTarget(value, index);
		if (result.target === undefined) {
			issues.push(...result.issues);

			continue;
		}

		if (seen.has(result.target.id)) issues.push(issue("duplicate_id", result.target.id));
		seen.add(result.target.id);
		targets.push(result.target);
	}

	return { targets, issues };
}

/** A redacted read is shown verbatim, never resaved as if it were the real secret. */
export function redactedSecretOf(target: BackupTarget): string | undefined {
	return target.type === "s3" ? target.secretAccessKey : undefined;
}

export function targetTemplate(type: BackupTargetType): BackupTarget {
	const common = { id: crypto.randomUUID(), enabled: true, retentionCount: 7 };
	if (type === "local") return { ...common, type, dir: "" };
	if (type === "s3") {
		return {
			...common,
			type,
			endpoint: "https://s3.example.com",
			bucket: "",
			region: "",
			accessKeyId: "",
			secretAccessKey: "",
			prefix: "",
			pathStyle: true,
		};
	}

	return {
		...common,
		type,
		host: "",
		port: 22,
		username: "",
		privateKeyPath: "",
		remoteDir: "",
		knownHostsPath: "~/.ssh/known_hosts",
	};
}
