import type { DownloadItemResult } from "@reelvault/sdk/client";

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
		if (result.status === "ok") succeeded.push(result.id);
		else failures.push({ id: result.id, code: result.code ?? "downloads.bulk_failed" });
	}

	return { succeeded, failed: failures.map((failure) => failure.id), failures };
}
