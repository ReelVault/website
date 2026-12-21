import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";

import { localApi, type PluginGrantScopeFact, readPluginGrantScope, readSetupLanEndpoints } from "@/client/local-api";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Contracts of the local extension endpoints until their shapes are published in the SDK. */

ensureDom();
overwriteGetLocale(() => "en");

interface RecordedRequest {
	url: string;
	method: string;
	headers: Headers;
	body: string;
}

const requests: RecordedRequest[] = [];
let responseBody: unknown = {};
let responseStatus = 200;
const originalFetch = globalThis.fetch;

function requestUrl(input: RequestInfo | URL): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

globalThis.fetch = mock((input: RequestInfo | URL, init?: RequestInit) => {
	const url = requestUrl(input);
	requests.push({
		url,
		method: init?.method ?? "GET",
		headers: new Headers(init?.headers),
		body: typeof init?.body === "string" ? init.body : "",
	});

	return Promise.resolve(
		new Response(JSON.stringify(responseBody), {
			status: responseStatus,
			headers: { "content-type": "application/json" },
		}),
	);
}) as unknown as typeof fetch;

afterAll(() => {
	globalThis.fetch = originalFetch;
	unregisterDom();
});

beforeEach(() => {
	requests.length = 0;
	responseStatus = 200;
	responseBody = {};
});

describe("setup restore contract", () => {
	test("previews with the setup token header and dryRun", async () => {
		responseBody = { fileName: "nightly.sqlite", confirmToken: "token-1", operationId: "op-1" };

		await localApi.previewSetupRestore({ fileName: "nightly.sqlite", pathRemap: [{ from: "/old", to: "/new" }] }, " setup-token ");

		expect(requests).toHaveLength(1);
		expect(requests[0]?.url).toBe("http://localhost:3030/v1/setup/restore");
		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.headers.get("x-setup-token")).toBe("setup-token");
		expect(requests[0]?.headers.get("content-type")).toContain("application/json");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			fileName: "nightly.sqlite",
			pathRemap: [{ from: "/old", to: "/new" }],
			dryRun: true,
		});
	});

	test("confirms with dryRun false and the confirm token", async () => {
		responseBody = {
			success: true,
			restarting: true,
			restoredFrom: "nightly.sqlite",
			preRestoreBackup: "pre.sqlite",
			manifestStatus: "valid",
		};

		const queued = await localApi.confirmSetupRestore({ fileName: "nightly.sqlite", force: true, confirmToken: "token-1" }, "");

		expect(queued.restoredFrom).toBe("nightly.sqlite");
		expect(requests[0]?.headers.get("x-setup-token")).toBeNull();
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			fileName: "nightly.sqlite",
			force: true,
			dryRun: false,
			confirmToken: "token-1",
		});
	});
});

describe("restore result and settings reset notice contracts", () => {
	test("reads and acknowledges the database restore result", async () => {
		responseBody = { fileName: "nightly.sqlite", outcome: "completed", preRestoreBackup: "pre.sqlite" };

		await localApi.getRestoreResult();
		await localApi.acknowledgeRestoreResult();

		expect(requests.map((request) => [request.method, request.url])).toEqual([
			["GET", "http://localhost:3030/v1/admin/database/restore-result"],
			["DELETE", "http://localhost:3030/v1/admin/database/restore-result"],
		]);
	});

	test("reads and acknowledges the settings reset notice", async () => {
		responseBody = { resetKeys: ["unknown.setting"], detectedAt: "2026-01-01T00:00:00.000Z" };

		await localApi.getSettingsResetNotice();
		await localApi.acknowledgeSettingsResetNotice();

		expect(requests.map((request) => [request.method, request.url])).toEqual([
			["GET", "http://localhost:3030/v1/admin/settings/reset-notice"],
			["DELETE", "http://localhost:3030/v1/admin/settings/reset-notice"],
		]);
	});

	test("maps a missing notice to the SDK's 404 error", async () => {
		responseStatus = 404;
		responseBody = { code: "entity.not_found", message: "No notice", params: { entityType: "database_restore_result" } };

		await expect(localApi.getRestoreResult()).rejects.toBeInstanceOf(ReelVaultError);
		try {
			await localApi.getRestoreResult();
		} catch (error) {
			expect(error).toMatchObject({ status: 404 });
		}
	});
});

describe("delete dryRun contracts", () => {
	test("previews account and profile deletion with dryRun=true", async () => {
		responseBody = { dryRun: true, profiles: 1, sessions: 2, files: 1, pluginRefusals: 0 };

		await localApi.previewDeleteUser("user/1");
		await localApi.previewDeleteProfile("user-1", "profile-1");

		expect(requests.map((request) => [request.method, request.url])).toEqual([
			["DELETE", "http://localhost:3030/v1/admin/users/user%2F1?dryRun=true"],
			["DELETE", "http://localhost:3030/v1/admin/users/user-1/profiles/profile-1?dryRun=true"],
		]);
	});
});

describe("optional server additions", () => {
	test("readSetupLanEndpoints accepts labeled IPv4 and IPv6 entries and ignores malformed ones", () => {
		const endpoints = readSetupLanEndpoints({
			lanEndpoints: [
				{ url: "http://192.168.1.10:3030", address: "192.168.1.10", family: "IPv4", interface: "eth0", label: "eth0 (IPv4)" },
				{ url: "http://[fe80::1%25eth0]:3030", address: "fe80::1", family: "IPv6", interface: "eth0", label: "eth0 (IPv6)" },
				{ url: "bad", family: "IPv9" },
			],
		});

		expect(endpoints).toEqual([
			{ url: "http://192.168.1.10:3030", address: "192.168.1.10", family: "IPv4", interface: "eth0", label: "eth0 (IPv4)" },
			{ url: "http://[fe80::1%25eth0]:3030", address: "fe80::1", family: "IPv6", interface: "eth0", label: "eth0 (IPv6)" },
		]);
		expect(readSetupLanEndpoints({ lanAddresses: ["http://192.168.1.10:3030"] })).toEqual([]);
	});

	test("readPluginGrantScope returns undefined when the server does not emit scope", () => {
		expect(readPluginGrantScope({ pluginId: "org.example" })).toBeUndefined();
		expect(readPluginGrantScope({ pluginId: "org.example", scope: { hosts: "bad" } })).toBeUndefined();
	});

	test("readPluginGrantScope parses a complete scope", () => {
		const scope: PluginGrantScopeFact = {
			hosts: ["api.example.com"],
			quotas: { httpRequestsPerMinute: 30 },
			routes: [{ method: "GET", path: "/search", access: "user" }],
			providers: [{ id: "tmdb", kind: "metadata" }],
			operations: [{ id: "search.query", phase: "around", priority: 10 }],
			csp: { "img-src": ["https://cdn.example.com"] },
		};

		expect(readPluginGrantScope({ pluginId: "org.example", scope })).toEqual(scope);
	});
});
