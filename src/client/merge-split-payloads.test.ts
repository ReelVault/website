import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { MergeCounts, SplitCounts } from "@reelvault/sdk/common";

import { reelvault } from "@/client/client";
import { buildMergeBody, buildSplitBody } from "@/client/merge-split-payloads";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { translateByKey } from "@/utils/translate-error";

/** The preview/write request shapes, rendered server facts and stable error codes of manual merge and split. */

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

const mergeCounts: MergeCounts = {
	sourcesProcessed: 2,
	sourcesDeleted: 2,
	mediaFilesMoved: 12,
	seasonsTransferred: 3,
	episodesTransferred: 9,
	episodesDeduplicated: 1,
	externalIdsMoved: 4,
	externalIdsSkipped: 0,
	providerLinksMoved: 2,
	providerLinksSkipped: 0,
	collectionsMoved: 1,
	collectionsSkipped: 0,
	providerRatingsMoved: 1,
	providerRatingsSkipped: 0,
	playlistItemsMoved: 2,
	playlistItemsSkipped: 0,
	userRatingsMoved: 2,
	userRatingsSkipped: 0,
	progressMoved: 5,
	historyMoved: 6,
};

const splitCounts: SplitCounts = {
	groupsFound: 3,
	groupsCreated: 2,
	mediaFilesMoved: 8,
	mediaFilesKept: 4,
	seasonsMoved: 2,
	episodesMoved: 6,
	moviesCreated: 0,
	collectionsCopied: 1,
	providerRatingsCopied: 1,
	playlistItemsCopied: 0,
	userRatingsCopied: 0,
	progressMoved: 3,
	historyMoved: 4,
	providerIdsCreated: 1,
};

describe("metadata merge", () => {
	test("preview and write use the same single source-id body", async () => {
		responseBody = {
			dryRun: true,
			targetId: "target-1",
			targetTitle: "Target",
			sourceIds: ["source-1"],
			summary: "ok",
			counts: mergeCounts,
			conflicts: [],
		};
		await reelvault.admin.sidecars.previewMetadataMerge("target-1", buildMergeBody(["source-1", "source-1"]));

		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/metadata/target-1/merge");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ sourceIds: ["source-1"], dryRun: true });

		requests.length = 0;
		responseBody = { applied: true, targetId: "target-1", sourceIds: ["source-1"], summary: "ok", counts: mergeCounts, conflicts: [] };
		await reelvault.admin.sidecars.mergeMetadata("target-1", buildMergeBody(["source-1"]));
		expect(requests[0]?.url).toContain("/metadata/target-1/merge");
		expect(requests[0]?.url).not.toContain("/preview");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ sourceIds: ["source-1"] });
	});
});

describe("metadata split", () => {
	test("folder mode sends a trimmed path prefix, library mode omits it", async () => {
		responseBody = {
			dryRun: true,
			metadataId: "target-1",
			mode: "folder",
			summary: "ok",
			counts: splitCounts,
			groups: [],
			conflicts: [],
		};
		await reelvault.admin.sidecars.previewMetadataSplit("target-1", buildSplitBody("folder", " /media/shows "));

		expect(requests[0]?.url).toContain("/metadata/target-1/split");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ mode: "folder", pathPrefix: "/media/shows", dryRun: true });

		requests.length = 0;
		await reelvault.admin.sidecars.splitMetadata("target-1", buildSplitBody("library", "/media/shows"));
		expect(requests[0]?.url).toContain("/metadata/target-1/split");
		expect(requests[0]?.url).not.toContain("/preview");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ mode: "library", dryRun: false });
	});

	test("stable merge and split failures translate with the server parameters", () => {
		expect(translateByKey("metadata.merge.same_id")).toBe("A title cannot be merged into itself.");
		expect(translateByKey("metadata.merge.too_many_sources", { limit: 20 })).toBe("At most 20 titles can be merged at once.");
		expect(translateByKey("metadata.split.no_files")).toBe("This title has no media files to split.");
	});
});
