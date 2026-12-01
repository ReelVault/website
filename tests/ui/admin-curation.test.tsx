import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { cleanup, render } from "@testing-library/react";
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
import { CurationFindingsList } from "@/pages/admin/curation/components/curation-findings-list";
import { CurationResultList } from "@/pages/admin/curation/components/curation-result-list";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { curationSearchValidator } from "@/types/search-params";
import { translateByKey } from "@/utils/translate-error";
import { ensureDom, unregisterDom } from "./register-dom";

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

afterEach(cleanup);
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
	test("the route keeps only known filters and whole page numbers", () => {
		expect(
			curationSearchValidator({
				q: "Show",
				libraryId: "lib-1",
				status: "ignored",
				source: "decode",
				reason: "probe_failed",
				blocked: "false",
				page: "2",
			}),
		).toEqual({ q: "Show", libraryId: "lib-1", status: "ignored", source: "decode", reason: "probe_failed", blocked: false, page: 2 });
		expect(curationSearchValidator({ q: "", status: "unknown", source: "watcher", reason: 7, blocked: "maybe", page: "0" })).toEqual({});
	});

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
		await reelvault.admin.getCurationFindings(toCurationQuery({ libraryId: "lib-1", reason: "probe_failed", page: 2 }));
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
		await reelvault.admin.matchCurationFindings(buildMatchBody("lib-1", "meta-1", selectedPaths([finding]), true));

		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/admin/curation/findings/match");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			libraryId: "lib-1",
			metadataId: "meta-1",
			filePaths: ["/media/Show S01E01.mkv"],
			dryRun: true,
		});
	});

	test("block and unblock send the exact server body", async () => {
		responseBody = { results: [], changedPaths: [finding.filePath] };
		await reelvault.admin.blockCurationPaths(buildBlockBody("lib-1", [finding.filePath], true, false));
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			libraryId: "lib-1",
			paths: ["/media/Show S01E01.mkv"],
			blocked: true,
			dryRun: false,
		});

		requests.length = 0;
		await reelvault.admin.blockCurationPaths(buildBlockBody("lib-1", [finding.filePath], false, false));
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			libraryId: "lib-1",
			paths: ["/media/Show S01E01.mkv"],
			blocked: false,
			dryRun: false,
		});
	});

	test("manual import omits blank identifiers and keeps a found path", async () => {
		responseBody = { metadataId: "meta-2", mediaFileId: "file-1", created: true };
		const result = await reelvault.admin.importCurationFinding(buildImportBody("lib-1", finding.filePath, "", ""));
		expect(requests[0]?.url).toContain("/admin/curation/import");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ libraryId: "lib-1", filePath: finding.filePath });
		expect(result).toEqual({ metadataId: "meta-2", mediaFileId: "file-1", created: true });
	});

	test("dry-run results show each path's own outcome and code", () => {
		const view = render(
			<CurationResultList
				results={[
					{ id: "/media/Show S01E01.mkv", ok: true, mediaFileId: null },
					{ id: "/media/Missing.mkv", ok: false, code: "admin.curation.finding_not_found" },
				]}
			/>,
		);

		expect(view.getAllByText("OK")).toHaveLength(1);
		expect(view.getByText("/media/Missing.mkv")).toBeTruthy();
		expect(view.getByText("The finding for this path no longer exists.")).toBeTruthy();
		view.unmount();
	});

	test("a finding's checkbox reflects the current selection", () => {
		const view = render(
			<CurationFindingsList
				items={[finding]}
				selected={new Set(["scan:/media/Show S01E01.mkv"])}
				onToggle={() => undefined}
				onToggleAll={() => undefined}
			/>,
		);

		const box = view.getByRole("checkbox", { name: "Select Show S01E01.mkv" }) as HTMLInputElement;
		expect(box.checked).toBe(true);
		view.unmount();
	});

	test("the same path from two sources is two separate selections", () => {
		expect(findingKey(finding)).toBe("scan:/media/Show S01E01.mkv");
		expect(findingKey({ ...finding, source: "decode" })).toBe("decode:/media/Show S01E01.mkv");
	});

	test("ignore sends one source and the selected paths", async () => {
		responseBody = { results: [{ id: finding.filePath, ok: true }] };
		await reelvault.admin.ignoreCurationFindings(buildIgnoreBody("lib-1", "decode", [finding.filePath], true));

		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/admin/curation/findings/ignore");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			libraryId: "lib-1",
			source: "decode",
			filePaths: ["/media/Show S01E01.mkv"],
			ignored: true,
		});
	});

	test("a decode finding shows its source and FFmpeg's messages", () => {
		const view = render(
			<CurationFindingsList
				items={[
					{
						...finding,
						source: "decode",
						reason: "decode_errors",
						mediaFileId: "file-1",
						decodeErrors: "[h264 @ 0x1] error while decoding MB 3 4",
					},
				]}
				selected={new Set()}
				onToggle={() => undefined}
				onToggleAll={() => undefined}
			/>,
		);

		expect(view.getByText("Decode check")).toBeTruthy();
		expect(view.getByText("FFmpeg reported decode errors")).toBeTruthy();
		expect(view.getByText("[h264 @ 0x1] error while decoding MB 3 4")).toBeTruthy();
		view.unmount();
	});

	test("stable curation codes translate without a fallback", () => {
		expect(translateByKey("admin.curation.duplicate_path")).toBe("A media file already exists at this path.");
		expect(translateByKey("admin.curation.too_many_ids", { limit: 50 })).toBe("A curator action holds at most 50 paths.");
	});
});
