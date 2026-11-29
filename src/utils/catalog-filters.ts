import { METADATA_RESOLUTION_VALUES, type MetadataFilters, type MetadataResolutionFilter } from "@reelvault/sdk";

/**
 * Stream-derived catalog filters. The facets and the matching list filters are
 * part of the SDK contract, so the website only needs the shared metadata type.
 */
export type CatalogFilters = MetadataFilters;

/** Parses a URL/select value into the typed resolution filter, dropping unknown buckets. */
export function parseResolutionFilter(value: string | null | undefined): MetadataResolutionFilter | "" {
	return METADATA_RESOLUTION_VALUES.find((candidate) => candidate === value) ?? "";
}

export const CATALOG_MEDIA_FACETS = ["resolution", "audioLanguage", "subtitleLanguage"] as const;
export type CatalogMediaFacet = (typeof CATALOG_MEDIA_FACETS)[number];

const MEDIA_FACET_FILTER: Record<CatalogMediaFacet, keyof MetadataFilters> = {
	resolution: "resolution",
	audioLanguage: "audioLanguage",
	subtitleLanguage: "subtitleLanguage",
};

/**
 * A stream facet must not be narrowed by its own selection — otherwise only
 * the chosen bucket survives. Every other filter still applies to its counts.
 */
export function facetFilters(filters: CatalogFilters): CatalogFilters {
	const result: CatalogFilters = { ...filters };
	for (const facet of CATALOG_MEDIA_FACETS) Reflect.deleteProperty(result, MEDIA_FACET_FILTER[facet]);

	return result;
}
