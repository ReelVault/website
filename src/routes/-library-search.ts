import type { SessionResponse } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";

import { authKeys } from "@/client/utils/query-keys";
import { getLibraryViewPreferences, type LibraryDefaultFilters } from "@/utils/library-view-preferences";

/**
 * The signed-in profile's library defaults for a route loader, read
 * synchronously from the query cache the `_web` auth guard
 * (`ensureAuthenticated`) fills just before the child loader runs — no extra
 * request, no hook. `undefined` (stock defaults) when no profile is cached.
 * Absent URL params seed from these, exactly as the mounted page seeds them.
 */
export function cachedLibraryDefaults(queryClient: QueryClient): LibraryDefaultFilters | undefined {
	const me = queryClient.getQueryData<SessionResponse>(authKeys.me());
	const profileId = me?.profile?.id;

	return profileId ? getLibraryViewPreferences(profileId).defaultFilters : undefined;
}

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
		 * Set by the navbar's quick-access links: a library page reseeds its filter
		 * state when this changes, so a preset applies even on the open library.
		 */
		libraryPreset?: string;
	}
}
