import { parsePageParam } from "@/types/search-params";

export { parsePageParam };

/** Taxonomy detail pages (genres, keywords, companies) read 24 rows per page. */
const TAXONOMY_DETAIL_PAGE_SIZE = 24;

/** validateSearch for list routes whose only param is the page. */
export function validatePageSearch(search: Record<string, unknown>): { page?: number } {
	return { page: parsePageParam(search.page, { pageSize: TAXONOMY_DETAIL_PAGE_SIZE }) };
}
