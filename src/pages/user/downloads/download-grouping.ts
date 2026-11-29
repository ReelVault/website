import type { PinnedDownloadJob } from "@/client/downloads-api";

export interface DownloadGroup {
	metadataId: string | null;
	jobs: PinnedDownloadJob[];
}

/** Groups the server's page by series without reordering it. */
export function groupDownloadsBySeries(jobs: readonly PinnedDownloadJob[]): DownloadGroup[] {
	const groups: DownloadGroup[] = [];
	const byMetadataId = new Map<string, DownloadGroup>();

	for (const job of jobs) {
		let group: DownloadGroup | undefined;
		if (job.metadataId !== null) group = byMetadataId.get(job.metadataId);

		if (!group) {
			group = { metadataId: job.metadataId, jobs: [] };
			groups.push(group);
			if (job.metadataId !== null) byMetadataId.set(job.metadataId, group);
		}

		group.jobs.push(job);
	}

	return groups;
}
