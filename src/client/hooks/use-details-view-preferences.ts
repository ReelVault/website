import { useSyncExternalStore } from "react";
import {
	DEFAULT_DETAILS_VIEW_PREFERENCES,
	type DetailsViewPreferences,
	getDetailsViewPreferences,
	subscribeDetailsViewPreferences,
} from "@/utils/details-view-preferences";
import { useCurrentUser } from "./use-current-profile";

/** The active profile's details-page layout, persisted locally when no server field exists. */
export function useDetailsViewPreferences(): DetailsViewPreferences {
	const { profile } = useCurrentUser();
	const profileId = profile?.id ?? "none";

	return useSyncExternalStore(
		subscribeDetailsViewPreferences,
		() => getDetailsViewPreferences(profileId),
		() => DEFAULT_DETAILS_VIEW_PREFERENCES,
	);
}
