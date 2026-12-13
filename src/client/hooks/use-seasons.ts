import { useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import { seasonFields } from "../utils/fields";
import { fetchAllPages } from "../utils/query-helpers";
import { seasonKeys } from "../utils/query-keys";

/** Page size for the whole-list season read; every page is fetched and merged. */
const SEASONS_PAGE_SIZE = 100;

export function useSeasons(metadataId: string) {
	return useQuery({
		queryKey: seasonKeys.byMetadata(metadataId),
		// Consumers treat the result as the complete season list (picker, player
		// lookup), so read to the end instead of the server's default first page.
		queryFn: () => fetchAllPages((page) => reelvault.seasons.getAll({ metadataId, fields: seasonFields, limit: SEASONS_PAGE_SIZE, page })),
		// Empty id = caller intentionally opted out (e.g. movies) — no request.
		enabled: metadataId !== "",
		staleTime: 1000 * 60 * 60 * 24,
	});
}
