import type { MetadataFilters } from "@reelvault/sdk";

/**
 * Stream-derived catalog filters. The facets are part of the SDK contract;
 * these query keys mirror the facet names so a selected bucket can be sent
 * back to the server without downloading a title list in the browser.
 */
export interface CatalogMediaFilters {
	resolution?: string | undefined;
	audioLanguage?: string | undefined;
	subtitleLanguage?: string | undefined;
}

export type CatalogFilters = MetadataFilters & CatalogMediaFilters;

export const CATALOG_MEDIA_FACETS = ["resolution", "audioLanguage", "subtitleLanguage"] as const;
export type CatalogMediaFacet = (typeof CATALOG_MEDIA_FACETS)[number];

const MEDIA_FACET_FILTER: Record<CatalogMediaFacet, keyof CatalogMediaFilters> = {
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
