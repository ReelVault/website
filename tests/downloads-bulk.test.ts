import { describe, expect, it } from "bun:test";
import { runDownloadBatch } from "@/client/utils/download-batch";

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

	it("continues after a per-item failure and reports which jobs failed", async () => {
		const result = await runDownloadBatch(["job-1", "job-2", "job-3"], "cancel", (jobId) =>
			jobId === "job-2" ? Promise.reject(new Error("not running")) : Promise.resolve(),
		);

		expect(result.succeeded.toSorted()).toEqual(["job-1", "job-3"]);
		expect(result.failed).toEqual(["job-2"]);
	});
});
