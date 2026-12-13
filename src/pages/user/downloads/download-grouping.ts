import type { DownloadsListItem } from "@reelvault/sdk/client";

export interface DownloadGroup {
	/** The server's metadata id, or its display title for files without one. */
	key: string;
	metadataId: string | null;
	title: string;
	type: DownloadsListItem["type"];
	jobs: DownloadsListItem[];
}

/** Groups the server's page without reordering it; labels come from the server's display fields. */
export function groupDownloadsBySeries(jobs: readonly DownloadsListItem[]): DownloadGroup[] {
	const groups: DownloadGroup[] = [];
	const byKey = new Map<string, DownloadGroup>();

	for (const job of jobs) {
		// Metadata id first, then the server's display title; a bare file has neither.
		const title = job.title ?? job.fileName ?? job.id;
		const key = job.metadataId ?? title;
		let group = byKey.get(key);

		if (!group) {
			group = { key, metadataId: job.metadataId, title, type: job.type, jobs: [] };
			groups.push(group);
			byKey.set(key, group);
		}

		group.jobs.push(job);
	}

	return groups;
}
