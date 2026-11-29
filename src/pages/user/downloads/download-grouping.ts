import type { PinnedDownloadJob } from "@/client/downloads-api";

export interface DownloadGroup {
	/** The server's metadata id, or its display title for files without one. */
	key: string;
	metadataId: string | null;
	title: string;
	type: PinnedDownloadJob["type"];
	jobs: PinnedDownloadJob[];
}

/** Groups the server's page without reordering it; labels come from the server's display fields. */
export function groupDownloadsBySeries(jobs: readonly PinnedDownloadJob[]): DownloadGroup[] {
	const groups: DownloadGroup[] = [];
	const byKey = new Map<string, DownloadGroup>();

	for (const job of jobs) {
		const key = job.metadataId ?? job.title;
		let group = byKey.get(key);

		if (!group) {
			group = { key, metadataId: job.metadataId, title: job.title, type: job.type, jobs: [] };
			groups.push(group);
			byKey.set(key, group);
		}

		group.jobs.push(job);
	}

	return groups;
}
