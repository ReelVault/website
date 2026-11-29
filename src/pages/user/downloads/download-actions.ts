import type { PinnedDownloadJob } from "@/client/downloads-api";
import type { DownloadBatchAction } from "@/client/utils/download-batch";

/** Job eligibility comes from the server's per-job decisions, never from a local status guess. */
export function canRunDownloadAction(job: PinnedDownloadJob, action: DownloadBatchAction): boolean {
	if (action === "retry") return job.actions?.refresh?.allowed === true;
	if (action === "cancel") return job.actions?.cancel?.allowed === true;

	return job.actions?.delete?.allowed !== false;
}
