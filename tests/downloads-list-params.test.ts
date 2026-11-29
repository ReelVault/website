import { describe, expect, it } from "bun:test";
import type { DownloadsListItem } from "@reelvault/sdk/client";
import { downloadListQuery } from "@/client/hooks/use-downloads";
import { chunkDownloadIds } from "@/client/utils/download-batch";
import { groupDownloadsBySeries } from "@/pages/user/downloads/download-grouping";

function job(id: string, metadataId: string | null, title: string, type: DownloadsListItem["type"] = "series"): DownloadsListItem {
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
		type,
		mediaType: type === "series" ? "tv_show" : "movie",
		title,
		seasonNumber: type === "series" ? 1 : null,
		episodeNumber: type === "series" ? 4 : null,
		episodeTitle: type === "series" ? "Pilot" : null,
	};
}

describe("download list request parameters", () => {
	it("sends page, filters, sort and search to the server", () => {
		expect(
			downloadListQuery({
				page: 3,
				limit: 25,
				status: "completed",
				type: "series",
				sortBy: "title",
				sortOrder: "asc",
				q: "pilot",
			}),
		).toEqual({ page: 3, limit: 25, status: "completed", type: "series", sortBy: "title", sortOrder: "asc", q: "pilot" });
	});

	it("omits the all filters and a blank search", () => {
		expect(downloadListQuery({ page: 1, status: "all", type: "all", q: "   " })).toEqual({ page: 1 });
	});

	it("splits large selections into 50-id bulk requests", () => {
		const ids = Array.from({ length: 51 }, (_, index) => `job-${index + 1}`);
		const chunks = chunkDownloadIds(ids);

		expect(chunks.map((chunk) => chunk.length)).toEqual([50, 1]);
		expect(chunks[0]?.at(0)).toBe("job-1");
		expect(chunks[1]).toEqual(["job-51"]);
	});
});

describe("download series grouping", () => {
	it("groups the server page in arrival order using the server's display title", () => {
		const first = job("job-1", "series-a", "Series A");
		const second = job("job-2", null, "Loose episode");
		const third = job("job-3", "series-a", "Series A");
		const fourth = job("job-4", "series-b", "Movie", "movie");

		expect(groupDownloadsBySeries([first, second, third, fourth])).toEqual([
			{ key: "series-a", metadataId: "series-a", title: "Series A", type: "series", jobs: [first, third] },
			{ key: "Loose episode", metadataId: null, title: "Loose episode", type: "series", jobs: [second] },
			{ key: "series-b", metadataId: "series-b", title: "Movie", type: "movie", jobs: [fourth] },
		]);
	});
});
