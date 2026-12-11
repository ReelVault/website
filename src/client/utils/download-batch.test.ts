import { describe, expect, it } from "bun:test";
import { chunkDownloadIds, runDownloadBatch, summarizeBulkResults } from "@/client/utils/download-batch";

describe("bounded per-item download batches", () => {
	it("sends every selected job with the requested action", async () => {
		const calls: Array<[string, string]> = [];
		const result = await runDownloadBatch(["job-1", "job-2", "job-3"], "retry", (jobId, action) => {
			calls.push([jobId, action]);

			return Promise.resolve();
		});

		expect(calls).toEqual([
			["job-1", "retry"],
			["job-2", "retry"],
			["job-3", "retry"],
		]);
		expect(result.succeeded.toSorted()).toEqual(["job-1", "job-2", "job-3"]);
		expect(result.failed).toEqual([]);
	});

	it("never runs more than four requests at once", async () => {
		const releases: Array<() => void> = [];
		let active = 0;
		let peak = 0;
		const started: string[] = [];
		const batch = runDownloadBatch(
			["1", "2", "3", "4", "5", "6"],
			"delete",
			async (jobId) => {
				started.push(jobId);
				active += 1;
				peak = Math.max(peak, active);

				await new Promise<void>((resolve) => {
					releases.push(() => {
						active -= 1;
						resolve();
					});
				});
			},
			4,
		);

		await new Promise<void>((resolve) => {
			queueMicrotask(resolve);
		});
		expect(started).toEqual(["1", "2", "3", "4"]);

		while (releases.length > 0) {
			releases.shift()?.();
			await new Promise<void>((resolve) => {
				queueMicrotask(resolve);
			});
		}

		const completed = await batch;
		expect(completed.succeeded.toSorted()).toEqual(["1", "2", "3", "4", "5", "6"]);
		expect(completed.failed).toEqual([]);
		expect(peak).toBe(4);
	});

	it("continues after a per-item failure and keeps its machine-readable code", async () => {
		const refused = Object.assign(new Error("not running"), { code: "download.cancel_unavailable" });
		const result = await runDownloadBatch(["job-1", "job-2", "job-3"], "cancel", (jobId) =>
			jobId === "job-2" ? Promise.reject(refused) : Promise.resolve(),
		);

		expect(result.succeeded.toSorted()).toEqual(["job-1", "job-3"]);
		expect(result.failures).toEqual([{ id: "job-2", code: "download.cancel_unavailable" }]);
	});
});

describe("bulk response outcomes", () => {
	it("summarizes the server's per-id results with their failure codes", () => {
		expect(
			summarizeBulkResults([
				{ id: "job-1", ok: true },
				{ id: "job-2", ok: false, code: "permission.denied" },
				{ id: "job-3", ok: false },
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
