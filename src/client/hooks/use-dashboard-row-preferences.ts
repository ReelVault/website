import { useSyncExternalStore } from "react";
import {
	type DashboardRowPreferences,
	DEFAULT_DASHBOARD_ROW_PREFERENCES,
	getDashboardRowPreferences,
	subscribeDashboardRowPreferences,
} from "@/utils/dashboard-row-preferences";
import { useCurrentUser } from "./use-current-profile";

/** The active profile's home-row visibility and order, persisted locally. */
export function useDashboardRowPreferences(): DashboardRowPreferences {
	const { profile } = useCurrentUser();
	const profileId = profile?.id ?? "none";

	return useSyncExternalStore(
		subscribeDashboardRowPreferences,
		() => getDashboardRowPreferences(profileId),
		() => DEFAULT_DASHBOARD_ROW_PREFERENCES,
	);
}
