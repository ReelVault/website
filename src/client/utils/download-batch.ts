import type { DownloadBulkAction, DownloadItemResult } from "@reelvault/sdk/client";

export const DOWNLOADS_BULK_LIMIT = 50;

/** Splits a selection into the maximum number of ids one bulk request accepts. */
export function chunkDownloadIds(jobIds: readonly string[], size = DOWNLOADS_BULK_LIMIT): string[][] {
	const chunks: string[][] = [];
	for (let index = 0; index < jobIds.length; index += size) chunks.push(jobIds.slice(index, index + size));

	return chunks;
}

export interface DownloadBatchFailure {
	id: string;
	code: string;
}

export interface DownloadBatchResult {
	succeeded: string[];
	failed: string[];
	failures: DownloadBatchFailure[];
}

/** Turns the server's per-id outcomes into the counts and reasons shown by the page. */
export function summarizeBulkResults(results: readonly DownloadItemResult[]): DownloadBatchResult {
	const succeeded: string[] = [];
	const failures: DownloadBatchFailure[] = [];

	for (const result of results) {
		if (result.ok) succeeded.push(result.id);
		else failures.push({ id: result.id, code: result.code ?? "downloads.bulk_failed" });
	}

	return { succeeded, failed: failures.map((failure) => failure.id), failures };
}

/** Older servers have no bulk route: issue one call per id with bounded concurrency. */
export async function runDownloadBatch(
	jobIds: readonly string[],
	action: DownloadBulkAction,
	run: (jobId: string, action: DownloadBulkAction) => Promise<unknown>,
	concurrency = 4,
): Promise<DownloadBatchResult> {
	const succeeded: string[] = [];
	const failures: DownloadBatchFailure[] = [];
	let cursor = 0;

	const worker = async () => {
		while (cursor < jobIds.length) {
			const jobId = jobIds.at(cursor);
			cursor += 1;
			if (jobId === undefined) break;

			try {
				await run(jobId, action);
				succeeded.push(jobId);
			} catch (error) {
				failures.push({ id: jobId, code: bulkFailureCode(error) });
			}
		}
	};

	const workers = Array.from({ length: Math.min(Math.max(concurrency, 1), jobIds.length) }, () => worker());
	await Promise.all(workers);

	return { succeeded, failed: failures.map((failure) => failure.id), failures };
}

/** Per-item errors stay machine-readable so the UI can translate them like the bulk response's `code`. */
export function bulkFailureCode(error: unknown): string {
	if (error && typeof error === "object") {
		const code = (error as { code?: unknown }).code;
		if (typeof code === "string" && code !== "") return code;
	}

	return "downloads.bulk_failed";
}
