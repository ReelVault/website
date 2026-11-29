import type { MergeBody, SplitBody, SplitMode } from "./admin-merge-split-api";

export function buildMergeBody(sourceIds: readonly string[]): MergeBody {
	return { sourceIds: [...new Set(sourceIds)] };
}

/** The server only accepts a path prefix in folder mode; blank stays absent. */
export function buildSplitBody(mode: SplitMode, pathPrefix?: string): SplitBody {
	const prefix = pathPrefix?.trim();
	return { mode, ...(mode === "folder" && prefix ? { pathPrefix: prefix } : {}) };
}
