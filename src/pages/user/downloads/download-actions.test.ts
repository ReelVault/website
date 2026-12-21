import { describe, expect, test } from "bun:test";

import type { DownloadsListItem } from "@reelvault/sdk/client";

import { canRunDownloadAction } from "@/pages/user/downloads/download-actions";

/** Job eligibility follows the server's explicit decisions; a missing decision is a denial. */

function job(actions: DownloadsListItem["actions"]): DownloadsListItem {
	return {
		id: "job-1",
		mediaFileId: "file-1",
		metadataId: null,
		quality: "720p-mobile",
		status: "completed",
		progressPercent: 100,
		sizeBytes: 1000,
		fileName: "job-1.mp4",
		downloadUrl: "/v1/downloads/job-1/file",
		errorCode: null,
		createdAt: "2026-11-01T10:00:00.000Z",
		updatedAt: "2026-11-01T11:00:00.000Z",
		pinned: false,
		actions,
		type: "movie",
		mediaType: "movie",
		title: "Title",
		seasonNumber: null,
		episodeNumber: null,
		episodeTitle: null,
	};
}

describe("download actions", () => {
	test("each action needs an explicit allowed true decision", () => {
		const allowed = job({ refresh: { allowed: true }, cancel: { allowed: true }, delete: { allowed: true } });

		expect(canRunDownloadAction(allowed, "retry")).toBe(true);
		expect(canRunDownloadAction(allowed, "cancel")).toBe(true);
		expect(canRunDownloadAction(allowed, "delete")).toBe(true);
	});

	test("a missing delete decision denies the action", () => {
		expect(canRunDownloadAction(job({}), "delete")).toBe(false);
		expect(canRunDownloadAction(job({ delete: { allowed: false, code: "permission.denied" } }), "delete")).toBe(false);
	});
});
