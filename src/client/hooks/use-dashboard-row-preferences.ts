import { type DashboardRowPreferences, dashboardRowPreferencesStore } from "@/utils/dashboard-row-preferences";
import { useStoredPreference } from "@/utils/storage-preferences";

import { useCurrentUser } from "./use-current-profile";

/** The active profile's home-row visibility and order, persisted locally. */
export function useDashboardRowPreferences(): DashboardRowPreferences {
	const { profile } = useCurrentUser();

	return useStoredPreference(dashboardRowPreferencesStore, profile?.id ?? "none");
}
