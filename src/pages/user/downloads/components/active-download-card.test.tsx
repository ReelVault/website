import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { DownloadsListItem } from "@reelvault/sdk/client";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Every active download card repeats the same Cancel button; it must be
 * named by the job it cancels, not by one generic label shared by all cards.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { ActiveDownloadCard } = await import("@/pages/user/downloads/components/active-download-card");

function activeJob(): DownloadsListItem {
	return {
		id: "job-1",
		mediaFileId: "file-1",
		metadataId: "series-a",
		quality: "720p-mobile",
		status: "processing",
		progressPercent: 40,
		sizeBytes: 2048,
		fileName: "episode.mp4",
		downloadUrl: "/v1/downloads/job-1/file",
		errorCode: null,
		createdAt: "2026-11-01T10:00:00.000Z",
		updatedAt: "2026-11-01T11:00:00.000Z",
		pinned: false,
		type: "series",
		mediaType: "tv_show",
		title: "Series A",
		seasonNumber: 1,
		episodeNumber: 4,
		episodeTitle: "Pilot",
	};
}

afterEach(cleanup);
afterAll(() => {
	unregisterDom();
});

describe("active download card accessible names", () => {
	test("cancel is named by the job title, not generically", () => {
		const view = render(<ActiveDownloadCard job={activeJob()} onDelete={() => undefined} />);

		expect(view.getByRole("button", { name: "Cancel download Series A" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Cancel" })).toBeNull();
	});
});
