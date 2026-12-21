import type { Page } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { seasonFields, type SeasonListRow } from "../utils/fields";
import { fetchAllPages } from "../utils/query-helpers";
import { seasonKeys } from "../utils/query-keys";

/** Page size for the whole-list season read; every page is fetched and merged. */
const SEASONS_PAGE_SIZE = 100;

export interface UseSeasonsOptions {
	/** Ask for the active profile's per-season watch counts (`progress` on each row). */
	includeProgress?: boolean;
}

export function useSeasons(metadataId: string, options?: UseSeasonsOptions) {
	const includeProgress = options?.includeProgress ?? false;

	return useQuery({
		queryKey: seasonKeys.byMetadata(metadataId, includeProgress),
		// Consumers treat the result as the complete season list (picker, player
		// lookup), so read to the end instead of the server's default first page.
		queryFn: async () => {
			const page = await fetchAllPages((pageNumber) =>
				reelvault.seasons.list({
					metadataId,
					fields: seasonFields,
					include: includeProgress ? ["progress"] : undefined,
					limit: SEASONS_PAGE_SIZE,
					page: pageNumber,
				}),
			);
			// `progress` is an include fragment, not a projected field, so the
			// projected row type does not carry it even when the request asked for it.
			const data: SeasonListRow[] = page.data;

			return { ...page, data } satisfies Page<SeasonListRow>;
		},
		// Empty id = caller intentionally opted out (e.g. movies) — no request.
		enabled: metadataId !== "",
		// Plain season rows are catalog data and keep the long stale time; the
		// progress variant carries the active profile's watched counts, so it
		// goes stale sooner as a backstop behind the progress invalidations
		// (`seasonKeys.progressAll`) and the profile-switch cache reset.
		staleTime: includeProgress ? 1000 * 60 * 5 : 1000 * 60 * 60 * 24,
	});
}
