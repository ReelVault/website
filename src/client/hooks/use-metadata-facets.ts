import type { FacetBucket, FacetName, FacetQuery, FacetResults, MetadataFilters } from "@reelvault/sdk";
import { useQuery } from "@tanstack/react-query";

import { reelvault } from "../client";
import { metadataKeys } from "../utils/query-keys";
import { usePruneSupersededQuery } from "./use-prune-superseded-query";

/** Count-only request for the filter options; one cached entry per filter set. */
export function metadataFacetsQueryOptions(filters: MetadataFilters, facets: readonly FacetName[]) {
	const query: MetadataFilters & FacetQuery<FacetName> = { ...filters, facets: [...facets] };

	return {
		queryKey: metadataKeys.facets(filters, facets),
		queryFn: () => reelvault.metadata.getFacets(query),
		staleTime: 1000 * 60 * 5,
	};
}

export function useMetadataFacets(filters: MetadataFilters, facets: readonly FacetName[]) {
	const options = metadataFacetsQueryOptions(filters, facets);
	// Same superseded-combination pruning as the library grid this rides along with.
	usePruneSupersededQuery(options.queryKey);

	return useQuery(options);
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
