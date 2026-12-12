import type { MetadataState } from "@reelvault/sdk";
import { reelvault } from "../client";

const STATE_PAGE_SIZE = 500;

/** The active profile's state of each title, read with `GET /metadata?metadataIds=…&include=state`, chunked at the page size. */
export async function fetchMetadataStates(ids: string[]): Promise<Map<string, MetadataState>> {
	const chunks = Array.from({ length: Math.ceil(ids.length / STATE_PAGE_SIZE) }, (_, index) =>
		ids.slice(index * STATE_PAGE_SIZE, (index + 1) * STATE_PAGE_SIZE),
	);
	const pages = await Promise.all(
		chunks.map((chunk) =>
			reelvault.metadata.getAll({ metadataIds: chunk.join(","), include: "state", fields: "id", limit: STATE_PAGE_SIZE }),
		),
	);
	const states = new Map<string, MetadataState>();
	for (const page of pages) {
		for (const row of page.data) {
			if (row.state !== undefined) states.set(row.id, row.state);
		}
	}

	return states;
}
