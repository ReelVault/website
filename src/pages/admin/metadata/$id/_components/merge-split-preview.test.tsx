import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { MergeCounts, SplitCounts } from "@reelvault/sdk/common";
import { cleanup, render } from "@testing-library/react";

import {
	MergeConflictList,
	MergeCountsGrid,
	SplitConflictList,
	SplitCountsGrid,
	SplitGroupList,
} from "@/pages/admin/metadata/$id/_components/merge-split-preview";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The preview/write request shapes, rendered server facts and stable error codes of manual merge and split. */

ensureDom();
overwriteGetLocale(() => "en");

const DETAIL = /S01E03/;
const TARGET_WINS = /this title wins/;
const TWO_FILES = /2 files/;
const KEEPS_ORIGINAL = /keeps this title/;
const KEPT_ON_ORIGINAL = /\(kept on this title\)/;

afterEach(cleanup);
afterAll(() => {
	unregisterDom();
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
});
