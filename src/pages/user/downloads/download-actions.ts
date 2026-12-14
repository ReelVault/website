import type { DownloadsListItem } from "@reelvault/sdk/client";
import type { DownloadBulkAction } from "@/client/hooks/use-downloads";

/** Job eligibility comes from the server's per-job decisions, never from a local status guess. */
export function canRunDownloadAction(job: DownloadsListItem, action: DownloadBulkAction): boolean {
	if (action === "retry") return job.actions?.refresh?.allowed === true;
	if (action === "cancel") return job.actions?.cancel?.allowed === true;

	return job.actions?.delete?.allowed !== false;
}
