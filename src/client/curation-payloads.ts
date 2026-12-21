import type { CurationBlockBody, CurationFinding, CurationIgnoreBody, CurationImportBody, CurationMatchBody } from "@reelvault/sdk/client";

import type { CurationPageSearch } from "@/types/search-params";

const DEFAULT_LIMIT = 50;

/** The list is always server-paged; the URL filter shape becomes the endpoint query unchanged. */
export function toCurationQuery(filters: CurationPageSearch) {
	return {
		page: filters.page ?? 1,
		limit: DEFAULT_LIMIT,
		...(filters.libraryId === undefined ? {} : { libraryId: filters.libraryId }),
		status: filters.status ?? "active",
		...(filters.source === undefined ? {} : { source: filters.source }),
		...(filters.reason === undefined ? {} : { reason: filters.reason }),
		...(filters.q === undefined ? {} : { q: filters.q }),
		...(filters.blocked === undefined ? {} : { blocked: filters.blocked }),
	};
}

/** One path can be in the queue once per source, so selection is keyed by both. */
export function findingKey(finding: Pick<CurationFinding, "source" | "filePath">): string {
	return `${finding.source}:${finding.filePath}`;
}

/** The server's bulk body takes paths only. */
export function selectedPaths(items: readonly CurationFinding[]): string[] {
	return [...new Set(items.map((item) => item.filePath))];
}

export function buildMatchBody(libraryId: string, metadataId: string, paths: readonly string[], dryRun: boolean): CurationMatchBody {
	return { libraryId, metadataId, filePaths: [...paths], dryRun };
}

export function buildBlockBody(libraryId: string, paths: readonly string[], blocked: boolean, dryRun: boolean): CurationBlockBody {
	return { libraryId, paths: [...paths], blocked, dryRun };
}

export function buildImportBody(libraryId: string, filePath: string, metadataId?: string, title?: string): CurationImportBody {
	return {
		libraryId,
		filePath,
		...(metadataId === undefined || metadataId === "" ? {} : { metadataId }),
		...(title === undefined || title === "" ? {} : { title }),
	};
}

export function buildIgnoreBody(
	libraryId: string,
	source: CurationIgnoreBody["source"],
	paths: readonly string[],
	ignored: boolean,
): CurationIgnoreBody {
	return { libraryId, source, filePaths: [...paths], ignored };
}
