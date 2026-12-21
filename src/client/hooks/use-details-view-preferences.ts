import { type DetailsViewPreferences, detailsViewPreferencesStore } from "@/utils/details-view-preferences";
import { useStoredPreference } from "@/utils/storage-preferences";

import { useCurrentUser } from "./use-current-profile";

/** The active profile's details-page layout, persisted locally when no server field exists. */
export function useDetailsViewPreferences(): DetailsViewPreferences {
	const { profile } = useCurrentUser();

	return useStoredPreference(detailsViewPreferencesStore, profile?.id ?? "none");
}
