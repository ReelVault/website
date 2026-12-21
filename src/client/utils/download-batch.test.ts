import { describe, expect, it } from "bun:test";

import { chunkDownloadIds, summarizeBulkResults } from "@/client/utils/download-batch";

describe("bulk response outcomes", () => {
	it("summarizes the server's per-id results with their failure codes", () => {
		expect(
			summarizeBulkResults([
				{ id: "job-1", status: "ok" },
				{ id: "job-2", status: "error", code: "permission.denied" },
				{ id: "job-3", status: "error" },
			]),
		).toEqual({
			succeeded: ["job-1"],
			failed: ["job-2", "job-3"],
			failures: [
				{ id: "job-2", code: "permission.denied" },
				{ id: "job-3", code: "downloads.bulk_failed" },
			],
		});
	});
});

describe("downloads-list-params", () => {
	describe("download list request parameters", () => {
		it("splits large selections into 50-id bulk requests", () => {
			const ids = Array.from({ length: 51 }, (_, index) => `job-${index + 1}`);
			const chunks = chunkDownloadIds(ids);

			expect(chunks.map((chunk) => chunk.length)).toEqual([50, 1]);
			expect(chunks[0]?.at(0)).toBe("job-1");
			expect(chunks[1]).toEqual(["job-51"]);
		});
	});
});
