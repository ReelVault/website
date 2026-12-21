import { afterAll, describe, expect, mock, test } from "bun:test";

import { reelvault } from "@/client/client";
import { parseTargetsJson, type TargetIssueCode, targetTemplate } from "@/pages/admin/database/components/backup-target-utils";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { translateByKey } from "@/utils/translate-error";

/** Offsite targets: test/run requests, JSON validation, redacted display and stable codes. */

ensureDom();
overwriteGetLocale(() => "en");

const originalFetch = globalThis.fetch;

function urlOf(input: string | URL | Request): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

const requests: Array<{ method: string; url: string }> = [];

globalThis.fetch = mock((input: string | URL | Request, init?: RequestInit) => {
	requests.push({ method: init?.method ?? "GET", url: urlOf(input) });

	return Promise.resolve(
		new Response(JSON.stringify({ id: "offsite-1", ok: true, code: null, fileName: "backup.sqlite" }), {
			status: 200,
			headers: { "content-type": "application/json" },
		}),
	);
}) as unknown as typeof fetch;

afterAll(() => {
	globalThis.fetch = originalFetch;
	unregisterDom();
});

function issueCodes(raw: string): TargetIssueCode[] {
	return parseTargetsJson(raw).issues.map((item) => item.code);
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Simulates a plain-HTTP LAN origin, where `crypto.randomUUID` is undefined but `getRandomValues` remains. */
function withoutRandomUuid(run: () => void): void {
	const original = Object.getOwnPropertyDescriptor(globalThis.crypto, "randomUUID");
	Object.defineProperty(globalThis.crypto, "randomUUID", { value: undefined, configurable: true, writable: true });
	try {
		run();
	} finally {
		if (original) Object.defineProperty(globalThis.crypto, "randomUUID", original);
		else Reflect.deleteProperty(globalThis.crypto, "randomUUID");
	}
}

describe("offsite backup targets", () => {
	test("test and run target the exact endpoints", async () => {
		const tested = await reelvault.admin.database.testBackupTarget("offsite-1");
		const ran = await reelvault.admin.database.runBackupTarget("offsite-1");

		expect(tested.ok).toBe(true);
		expect(ran.fileName).toBe("backup.sqlite");
		expect(requests).toHaveLength(2);
		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/admin/backup-targets/offsite-1/test");
		expect(requests[1]?.method).toBe("POST");
		expect(requests[1]?.url).toContain("/admin/backup-targets/offsite-1/run");
	});

	test("accepts complete local, S3 and SFTP settings JSON", () => {
		const raw = JSON.stringify([
			{ id: "local-1", type: "local", dir: "/mnt/offsite", enabled: true, retentionCount: 7 },
			{
				id: "s3-1",
				type: "s3",
				endpoint: "https://s3.example.com",
				bucket: "backups",
				region: "eu",
				accessKeyId: "key",
				secretAccessKey: "real-secret",
				prefix: "rv",
				pathStyle: false,
			},
			{
				id: "sftp-1",
				type: "sftp",
				host: "backup.example.com",
				username: "rv",
				privateKeyPath: "/home/rv/.ssh/id_ed25519",
				remoteDir: "/srv/backups",
			},
		]);
		const parsed = parseTargetsJson(raw);

		expect(parsed.issues).toEqual([]);
		expect(parsed.targets.map((target) => target.type)).toEqual(["local", "s3", "sftp"]);
		expect(parsed.targets[1]).toMatchObject({ endpoint: "https://s3.example.com/", pathStyle: false });
		expect(parsed.targets[2]).toMatchObject({ port: 22, knownHostsPath: "~/.ssh/known_hosts" });
	});

	test("rejects malformed JSON, duplicate ids and invalid fields", () => {
		expect(issueCodes("not json")).toEqual(["invalid_json"]);
		expect(issueCodes("{}")).toEqual(["not_array"]);
		expect(
			issueCodes(
				JSON.stringify([
					{ id: "dup", type: "local", dir: "/a" },
					{ id: "dup", type: "local", dir: "/b" },
				]),
			),
		).toContain("duplicate_id");
		expect(issueCodes(JSON.stringify([{ id: "l", type: "local", dir: "" }]))).toEqual(["invalid_local"]);
		expect(
			issueCodes(
				JSON.stringify([
					{ id: "s", type: "s3", endpoint: "ftp://bad", bucket: "b", region: "r", accessKeyId: "k", secretAccessKey: "s", prefix: "" },
				]),
			),
		).toEqual(["invalid_endpoint"]);
		expect(
			issueCodes(
				JSON.stringify([
					{
						id: "s",
						type: "s3",
						endpoint: "https://s3.example.com",
						bucket: "b",
						region: "r",
						accessKeyId: "k",
						secretAccessKey: "***",
						prefix: "",
					},
				]),
			),
		).toEqual(["redacted_secret"]);
		expect(
			issueCodes(JSON.stringify([{ id: "f", type: "sftp", host: "h", port: 70_000, username: "u", privateKeyPath: "k", remoteDir: "d" }])),
		).toEqual(["invalid_sftp"]);
		expect(issueCodes(JSON.stringify([{ id: "bad id", type: "local", dir: "/a", retentionCount: 0 }]))).toEqual(["invalid_common"]);
	});

	test("target templates get a v4 id even without crypto.randomUUID (plain-HTTP LAN)", () => {
		withoutRandomUuid(() => {
			const ids = (["local", "s3", "sftp"] as const).map((type) => {
				const target = targetTemplate(type);

				expect(target.type).toBe(type);
				expect(target.enabled).toBe(true);
				expect(target.id).toMatch(UUID_V4);

				return target.id;
			});

			expect(new Set(ids).size).toBe(ids.length);
		});
		expect(typeof globalThis.crypto.randomUUID).toBe("function");
	});

	test("stable target failures are translated", () => {
		expect(translateByKey("backup.targets_invalid")).toBe("The configured backup targets are invalid.");
		expect(translateByKey("backup.target_invalid")).toBe("The backup target configuration is invalid.");
		expect(translateByKey("backup.target_unsupported")).toBe("This backup target type is not supported on this server.");
	});
});
