import type { MetadataNewContentFields } from "@reelvault/sdk";

import { newContentKind } from "@/utils/new-content-badge";

/** Only labels the server can actually supply: a ranking or the new-content fields. */
export type PosterCalloutKind = "top10" | "new_season" | "recently_added";

export function resolvePosterCallout(callout: "top10" | undefined, metadata: Partial<MetadataNewContentFields>): PosterCalloutKind | null {
	if (callout === "top10") return "top10";

	const newContent = newContentKind(metadata);
	if (newContent === "episodes") return "new_season";
	if (newContent === "title") return "recently_added";

	return null;
}
