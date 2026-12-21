import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { reelvault } from "@/client/client";
import {
	buildBlockBody,
	buildIgnoreBody,
	buildImportBody,
	buildMatchBody,
	findingKey,
	selectedPaths,
	toCurationQuery,
} from "@/client/curation-payloads";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { translateByKey } from "@/utils/translate-error";

/** Server-side filter params, selection payloads, dry-run output and stable curation codes. */

ensureDom();
overwriteGetLocale(() => "en");

const originalFetch = globalThis.fetch;
const requests: Array<{ method: string; url: string; body: string }> = [];
let responseBody: unknown = {};

function urlOf(input: string | URL | Request): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;

	return input.url;
}

globalThis.fetch = mock((input: string | URL | Request, init?: RequestInit) => {
	requests.push({
		method: init?.method ?? "GET",
		url: urlOf(input),
		body: typeof init?.body === "string" ? init.body : "",
	});

	return Promise.resolve(new Response(JSON.stringify(responseBody), { status: 200, headers: { "content-type": "application/json" } }));
}) as unknown as typeof fetch;

afterAll(() => {
	globalThis.fetch = originalFetch;
	unregisterDom();
});

beforeEach(() => {
	requests.length = 0;
	responseBody = {};
});

const finding = {
	libraryId: "lib-1",
	filePath: "/media/Show S01E01.mkv",
	fileName: "Show S01E01.mkv",
	source: "scan" as const,
	reason: "no_metadata_match" as const,
	status: "active" as const,
	blocked: false,
	mediaFileId: null,
	suspect: null,
	decodeErrors: null,
};

describe("curation list query", () => {
	test("only the chosen filters reach the server query", () => {
		expect(toCurationQuery({ q: "Show", status: "ignored", blocked: false, page: 3 })).toEqual({
			page: 3,
			limit: 50,
			status: "ignored",
			q: "Show",
			blocked: false,
		});
		expect(toCurationQuery({})).toEqual({ page: 1, limit: 50, status: "active" });
		expect(toCurationQuery({ source: "audit" })).toEqual({ page: 1, limit: 50, status: "active", source: "audit" });
	});

	test("the findings request sends the filters as server paging params", async () => {
		responseBody = { page: 2, limit: 50, total: 0, totalPages: 0, hasMore: false, data: [] };
		await reelvault.admin.sidecars.listCurationFindings(toCurationQuery({ libraryId: "lib-1", reason: "probe_failed", page: 2 }));
		const url = new URL(requests[0]?.url ?? "");

		expect(requests[0]?.method).toBe("GET");
		expect(url.pathname.endsWith("/admin/curation/findings")).toBe(true);
		expect(Object.fromEntries(url.searchParams)).toEqual({
			page: "2",
			limit: "50",
			libraryId: "lib-1",
			status: "active",
			reason: "probe_failed",
		});
	});
});

describe("curation bulk actions", () => {
	test("selection carries each path once into the match body", async () => {
		expect(selectedPaths([finding, finding, { ...finding, filePath: "/media/Show S01E02.mkv" }])).toEqual([
			"/media/Show S01E01.mkv",
			"/media/Show S01E02.mkv",
		]);
		responseBody = { metadataId: "meta-1", results: [{ id: finding.filePath, ok: true, mediaFileId: null }] };
		await reelvault.admin.sidecars.bulkMatchCurationFindings(buildMatchBody("lib-1", "meta-1", selectedPaths([finding]), true));

		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/admin/curation/findings/bulk-match");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			libraryId: "lib-1",
			metadataId: "meta-1",
			filePaths: ["/media/Show S01E01.mkv"],
			dryRun: true,
		});
	});

	test("block and unblock send the exact server body", async () => {
		responseBody = { results: [], changedPaths: [finding.filePath] };
		await reelvault.admin.sidecars.bulkBlockCurationPaths(buildBlockBody("lib-1", [finding.filePath], true, false));
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			libraryId: "lib-1",
			paths: ["/media/Show S01E01.mkv"],
			blocked: true,
			dryRun: false,
		});

		requests.length = 0;
		await reelvault.admin.sidecars.bulkBlockCurationPaths(buildBlockBody("lib-1", [finding.filePath], false, false));
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			libraryId: "lib-1",
			paths: ["/media/Show S01E01.mkv"],
			blocked: false,
			dryRun: false,
		});
	});

	test("manual import omits blank identifiers and keeps a found path", async () => {
		responseBody = { metadataId: "meta-2", mediaFileId: "file-1", created: true };
		const result = await reelvault.admin.sidecars.importCurationFinding(buildImportBody("lib-1", finding.filePath, "", ""));
		expect(requests[0]?.url).toContain("/admin/curation/import");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ libraryId: "lib-1", filePath: finding.filePath });
		expect(result).toEqual({ metadataId: "meta-2", mediaFileId: "file-1", created: true });
	});

	test("the same path from two sources is two separate selections", () => {
		expect(findingKey(finding)).toBe("scan:/media/Show S01E01.mkv");
		expect(findingKey({ ...finding, source: "decode" })).toBe("decode:/media/Show S01E01.mkv");
	});

	test("ignore sends one source and the selected paths", async () => {
		responseBody = { results: [{ id: finding.filePath, ok: true }] };
		await reelvault.admin.sidecars.bulkIgnoreCurationFindings(buildIgnoreBody("lib-1", "decode", [finding.filePath], true));

		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/admin/curation/findings/bulk-ignore");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			libraryId: "lib-1",
			source: "decode",
			filePaths: ["/media/Show S01E01.mkv"],
			ignored: true,
		});
	});

	test("stable curation codes translate without a fallback", () => {
		expect(translateByKey("admin.curation.duplicate_path")).toBe("A media file already exists at this path.");
		expect(translateByKey("admin.curation.too_many_ids", { limit: 50 })).toBe("A curator action holds at most 50 paths.");
	});
});
