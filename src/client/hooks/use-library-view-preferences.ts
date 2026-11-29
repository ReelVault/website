import { useSyncExternalStore } from "react";
import {
	DEFAULT_LIBRARY_VIEW_PREFERENCES,
	getLibraryViewPreferences,
	type LibraryViewPreferences,
	subscribeLibraryViewPreferences,
} from "@/utils/library-view-preferences";
import { useCurrentUser } from "./use-current-profile";

/** The active profile's library layout and default filters, persisted locally. */
export function useLibraryViewPreferences(): LibraryViewPreferences {
	const { profile } = useCurrentUser();
	const profileId = profile?.id ?? "none";

	return useSyncExternalStore(
		subscribeLibraryViewPreferences,
		() => getLibraryViewPreferences(profileId),
		() => DEFAULT_LIBRARY_VIEW_PREFERENCES,
	);
}
