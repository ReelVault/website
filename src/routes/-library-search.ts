/** Query-string keys the library filters own (see use-library-logic); absent keys mean "default". */
const LIBRARY_SEARCH_KEYS = [
	"q",
	"sortBy",
	"sortOrder",
	"yearFrom",
	"yearTo",
	"ratingFrom",
	"ratingTo",
	"genres",
	"durationMin",
	"durationMax",
	"watched",
	"rating",
	"letter",
	"decade",
	"resolution",
	"audioLanguage",
	"subtitleLanguage",
	"groupBy",
	"foldersFirst",
	"unwatchedFirst",
	"newIn7Days",
] as const;

type LibrarySearch = Partial<Record<(typeof LIBRARY_SEARCH_KEYS)[number], string>>;

/** Shared by the /movies and /series routes so the router types search updates from the filters hook. */
export function validateLibrarySearch(search: Record<string, unknown>): LibrarySearch {
	const result: LibrarySearch = {};
	for (const key of LIBRARY_SEARCH_KEYS) {
		const value = search[key];
		if (typeof value === "string") result[key] = value;
	}

	return result;
}

declare module "@tanstack/react-router" {
	interface HistoryState {
		/**
		 * Set by the navbar's quick-access links: a library page remounts its filter
		 * state when this changes, so a preset applies even on the open library.
		 */
		libraryPreset?: string;
	}
}
