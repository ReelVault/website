import type { MetadataByIdResponse } from "@reelvault/sdk";

/**
 * The editor's row: the by-id SDK response — the core row plus the include fragments
 * it asks for (`externalIds` carries the provider rows). The by-id response carries
 * no `lockedFields`; the form starts every lock untoggled and only sends the
 * field when the user actually changed a lock.
 */
export type MetadataEditorRow = MetadataByIdResponse;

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
