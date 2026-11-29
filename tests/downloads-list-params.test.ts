import { describe, expect, it } from "bun:test";
import type { PinnedDownloadJob } from "@/client/downloads-api";
import { downloadListQuery } from "@/client/downloads-api";
import { groupDownloadsBySeries } from "@/pages/user/downloads/download-grouping";

function job(id: string, metadataId: string | null): PinnedDownloadJob {
	return {
		id,
		mediaFileId: `file-${id}`,
		metadataId,
		quality: "720p-mobile",
		status: "completed",
		progressPercent: 100,
		sizeBytes: 1000,
		fileName: `${id}.mp4`,
		downloadUrl: `/v1/downloads/${id}/file`,
		errorCode: null,
		createdAt: "2026-11-01T10:00:00.000Z",
		updatedAt: "2026-11-01T11:00:00.000Z",
		pinned: false,
	};
}

describe("download list request parameters", () => {
	it("sends page, filters and order to the server", () => {
		expect(
			downloadListQuery({
				page: 3,
				limit: 25,
				status: "completed",
				type: "series",
				sortBy: "fileName",
				sortOrder: "asc",
			}),
		).toEqual({ page: 3, limit: 25, status: "completed", type: "series", sortBy: "fileName", sortOrder: "asc" });
	});

	it("omits the all filters so the server sees no local filter value", () => {
		expect(downloadListQuery({ page: 1, status: "all", type: "all" })).toEqual({ page: 1 });
	});
});

describe("download series grouping", () => {
	it("groups the server page by series in the order it arrived and keeps unattached jobs together", () => {
		const first = job("job-1", "series-a");
		const second = job("job-2", null);
		const third = job("job-3", "series-a");
		const fourth = job("job-4", "series-b");

		expect(groupDownloadsBySeries([first, second, third, fourth])).toEqual([
			{ metadataId: "series-a", jobs: [first, third] },
			{ metadataId: null, jobs: [second] },
			{ metadataId: "series-b", jobs: [fourth] },
		]);
	});
});
