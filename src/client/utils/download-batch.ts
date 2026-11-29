export type DownloadBatchAction = "delete" | "retry" | "cancel";

export interface DownloadBatchResult {
	succeeded: string[];
	failed: string[];
}

/** Per-item calls are bounded so a large selection cannot open unlimited requests at once. */
export async function runDownloadBatch(
	jobIds: readonly string[],
	action: DownloadBatchAction,
	run: (jobId: string, action: DownloadBatchAction) => Promise<unknown>,
	concurrency = 4,
): Promise<DownloadBatchResult> {
	const succeeded: string[] = [];
	const failed: string[] = [];
	let cursor = 0;

	const worker = async () => {
		while (cursor < jobIds.length) {
			const jobId = jobIds.at(cursor);
			cursor += 1;
			if (jobId === undefined) break;

			try {
				await run(jobId, action);
				succeeded.push(jobId);
			} catch {
				failed.push(jobId);
			}
		}
	};

	const workers = Array.from({ length: Math.min(Math.max(concurrency, 1), jobIds.length) }, () => worker());
	await Promise.all(workers);

	return { succeeded, failed };
}
