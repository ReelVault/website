import { afterAll, describe, expect, mock, test } from "bun:test";
import { render } from "@testing-library/react";
import { adminBackupTargetsApi } from "@/client/admin-backup-targets-api";
import { BACKUP_TARGETS_SETTING_KEY, parseTargetsJson, type TargetIssueCode } from "@/pages/admin/database/components/backup-target-utils";
import { TargetFields } from "@/pages/admin/database/components/backup-targets-section";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { translateByKey } from "@/utils/translate-error";
import { ensureDom, unregisterDom } from "./register-dom";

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

describe("offsite backup targets", () => {
	test("test and run target the exact endpoints", async () => {
		const tested = await adminBackupTargetsApi.test("offsite-1");
		const ran = await adminBackupTargetsApi.run("offsite-1");

		expect(tested.ok).toBe(true);
		expect(ran.fileName).toBe("backup.sqlite");
		expect(requests).toHaveLength(2);
		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/admin/backups/targets/offsite-1/test");
		expect(requests[1]?.method).toBe("POST");
		expect(requests[1]?.url).toContain("/admin/backups/targets/offsite-1/run");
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

	test("renders the redacted secret instead of implying the real key is stored", () => {
		const view = render(
			<TargetFields
				target={{
					id: "s3-1",
					type: "s3",
					enabled: true,
					retentionCount: 7,
					endpoint: "https://s3.example.com/",
					bucket: "backups",
					region: "eu",
					accessKeyId: "key",
					secretAccessKey: "***",
					prefix: "",
					pathStyle: true,
				}}
			/>,
		);

		expect(view.container.textContent).toContain("***");
		expect(view.container.textContent).not.toContain("real-secret");
		expect(BACKUP_TARGETS_SETTING_KEY).toBe("system.database.backupTargets");
	});

	test("stable target failures are translated", () => {
		expect(translateByKey("backup.targets_invalid")).toBe("The configured backup targets are invalid.");
		expect(translateByKey("backup.target_invalid")).toBe("The backup target configuration is invalid.");
		expect(translateByKey("backup.target_unsupported")).toBe("This backup target type is not supported on this server.");
	});
});
