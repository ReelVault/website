import type { MetadataByIdResponse } from "@reelvault/sdk";
import type { LegacyMetadataDetailFields } from "@/client/utils/fields";

/**
 * The editor's row: the by-id core plus the include fragments it asks for. `providers`
 * and `lockedFields` have no include yet and stay optional, so every read degrades.
 */
export type MetadataEditorRow = MetadataByIdResponse & LegacyMetadataDetailFields;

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
