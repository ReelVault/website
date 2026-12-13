import type { MetadataListItem } from "@reelvault/sdk";
import type { LegacyMetadataRelations } from "@/client/utils/fields";

/**
 * The editor's row: the metadata list item plus the relations a pre-1.7 server still
 * sends. The 1.7 contract moves them behind includes, so they are optional here and
 * every read degrades instead of assuming they exist.
 */
export type MetadataEditorRow = MetadataListItem & LegacyMetadataRelations;

export interface MetadataFormState {
	title: string;
	sortTitle: string;
	numberingMode: string;
	originalTitle: string;
	overview: string;
	tagline: string;
	status: string;
	releaseDate: string;
	budget: string;
	revenue: string;
	lockedFields: string[];
}

/** Fields edited in BasicInfoSection — intentionally without `overview` and `lockedFields`,
 *  so a keystroke in one does not re-render the other (separate state slices). */
export interface MetadataBasicFields {
	title: string;
	sortTitle: string;
	numberingMode: string;
	originalTitle: string;
	tagline: string;
	status: string;
	releaseDate: string;
	budget: string;
	revenue: string;
}
