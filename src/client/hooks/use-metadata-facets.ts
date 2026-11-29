import type { FacetBucket, FacetQuery, FacetResults } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";
import type { CatalogFilters } from "../../utils/catalog-filters";
import { reelvault } from "../client";
import { metadataKeys } from "../utils/query-keys";

/** Count-only request for the filter options; one cached entry per filter set. */
export function metadataFacetsQueryOptions(filters: CatalogFilters, facets: readonly string[]) {
	const query: CatalogFilters & FacetQuery = { ...filters, facets: [...facets] };

	return {
		queryKey: metadataKeys.facets(filters, facets),
		queryFn: () => reelvault.metadata.getFacets(query),
		staleTime: 1000 * 60 * 5,
	};
}

export function useMetadataFacets(filters: CatalogFilters, facets: readonly string[]) {
	return useQuery(metadataFacetsQueryOptions(filters, facets));
}

/** Counts for one facet as a plain map; missing buckets stay absent so no count is invented. */
export function facetBuckets(facets: FacetResults | undefined, name: string): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const [value, bucket] of Object.entries(facets?.[name] ?? {})) counts[value] = bucket.count;

	return counts;
}

/** Server buckets with their optional display label; unknown values keep their wire value. */
export function facetOptions(facets: FacetResults | undefined, name: string): Array<{ value: string; label: string; count: number }> {
	return Object.values(facets?.[name] ?? {}).map((bucket: FacetBucket) => ({
		value: bucket.value,
		label: bucket.label ?? bucket.value,
		count: bucket.count,
	}));
}
