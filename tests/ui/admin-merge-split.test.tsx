import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { MergeCounts, SplitCounts } from "@reelvault/sdk/common";
import { cleanup, render } from "@testing-library/react";
import { reelvault } from "@/client/client";
import { buildMergeBody, buildSplitBody } from "@/client/merge-split-payloads";
import {
	MergeConflictList,
	MergeCountsGrid,
	SplitConflictList,
	SplitCountsGrid,
	SplitGroupList,
} from "@/pages/admin/metadata/$id/_components/merge-split-preview";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { translateByKey } from "@/utils/translate-error";
import { ensureDom, unregisterDom } from "./register-dom";

/** The preview/write request shapes, rendered server facts and stable error codes of manual merge and split. */

ensureDom();
overwriteGetLocale(() => "en");

const DETAIL = /S01E03/;
const TARGET_WINS = /this title wins/;
const TWO_FILES = /2 files/;
const KEEPS_ORIGINAL = /keeps this title/;
const KEPT_ON_ORIGINAL = /\(kept on this title\)/;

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

afterEach(cleanup);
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
	watchlistMoved: 2,
	watchlistSkipped: 0,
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
	watchlistCopied: 0,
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
		await reelvault.admin.previewMetadataMerge("target-1", buildMergeBody(["source-1", "source-1"]));

		expect(requests[0]?.method).toBe("POST");
		expect(requests[0]?.url).toContain("/admin/metadata/target-1/merge/preview");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ sourceIds: ["source-1"] });

		requests.length = 0;
		responseBody = { applied: true, targetId: "target-1", sourceIds: ["source-1"], summary: "ok", counts: mergeCounts, conflicts: [] };
		await reelvault.admin.mergeMetadata("target-1", buildMergeBody(["source-1"]));
		expect(requests[0]?.url).toContain("/admin/metadata/target-1/merge");
		expect(requests[0]?.url).not.toContain("/preview");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ sourceIds: ["source-1"] });
	});

	test("preview renders server counts and conflicts with their resolutions", () => {
		const view = render(
			<>
				<MergeCountsGrid counts={mergeCounts} />
				<MergeConflictList
					conflicts={[
						{
							sourceId: "source-1",
							kind: "episode_numbering",
							detail: "S01E03",
							resolution: "target_wins",
						},
					]}
				/>
			</>,
		);

		expect(view.getByText("Files moved").nextElementSibling?.textContent).toBe("12");
		expect(view.getByText("Sources deleted").nextElementSibling?.textContent).toBe("2");
		expect(view.getByText("Episode numbering")).toBeTruthy();
		expect(view.getByText(DETAIL)).toBeTruthy();
		expect(view.getByText(TARGET_WINS)).toBeTruthy();
		view.unmount();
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
		await reelvault.admin.previewMetadataSplit("target-1", buildSplitBody("folder", " /media/shows "));

		expect(requests[0]?.url).toContain("/admin/metadata/target-1/split/preview");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ mode: "folder", pathPrefix: "/media/shows" });

		requests.length = 0;
		await reelvault.admin.splitMetadata("target-1", buildSplitBody("library", "/media/shows"));
		expect(requests[0]?.url).toContain("/admin/metadata/target-1/split");
		expect(requests[0]?.url).not.toContain("/preview");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ mode: "library" });
	});

	test("preview renders proposed groups, counts and conflicts", () => {
		const view = render(
			<>
				<SplitCountsGrid counts={splitCounts} />
				<SplitGroupList
					groups={[
						{
							key: "lib-1",
							label: "Movies",
							grouping: "library",
							title: "Example (Movies)",
							fileIds: ["file-1", "file-2"],
							providerIds: {},
							keepsOriginal: true,
						},
					]}
				/>
				<SplitConflictList conflicts={[{ groupKey: "lib-2", kind: "shared_season", detail: "S01", resolution: "kept_on_original" }]} />
			</>,
		);

		expect(view.getByText("Groups found").nextElementSibling?.textContent).toBe("3");
		expect(view.getByText("Example (Movies)")).toBeTruthy();
		expect(view.getByText(TWO_FILES)).toBeTruthy();
		expect(view.getByText(KEEPS_ORIGINAL)).toBeTruthy();
		expect(view.getByText(KEPT_ON_ORIGINAL)).toBeTruthy();
		view.unmount();
	});

	test("stable merge and split failures translate with the server parameters", () => {
		expect(translateByKey("metadata.merge.same_id")).toBe("A title cannot be merged into itself.");
		expect(translateByKey("metadata.merge.too_many_sources", { limit: 20 })).toBe("At most 20 titles can be merged at once.");
		expect(translateByKey("metadata.split.no_files")).toBe("This title has no media files to split.");
	});
});
