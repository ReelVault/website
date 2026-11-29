import type { MetadataSplitBody } from "@reelvault/sdk/client";
import type { MetadataMergeBody } from "@reelvault/sdk/common";

export function buildMergeBody(sourceIds: readonly string[]): MetadataMergeBody {
	return { sourceIds: [...new Set(sourceIds)] };
}

/** The server only accepts a path prefix in folder mode; blank stays absent. */
export function buildSplitBody(mode: MetadataSplitBody["mode"], pathPrefix?: string): MetadataSplitBody {
	const prefix = pathPrefix?.trim();
	return { mode, ...(mode === "folder" && prefix ? { pathPrefix: prefix } : {}) };
}
