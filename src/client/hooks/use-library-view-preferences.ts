import { type LibraryViewPreferences, libraryViewPreferencesStore } from "@/utils/library-view-preferences";
import { useStoredPreference } from "@/utils/storage-preferences";

import { useCurrentUser } from "./use-current-profile";

/** The active profile's library layout and default filters, persisted locally. */
export function useLibraryViewPreferences(): LibraryViewPreferences {
	const { profile } = useCurrentUser();

	return useStoredPreference(libraryViewPreferencesStore, profile?.id ?? "none");
}
