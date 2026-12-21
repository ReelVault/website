import { libraryOrderPreference } from "@/utils/library-order-preferences";
import { useStoredPreference } from "@/utils/storage-preferences";

import { useCurrentUser } from "./use-current-profile";

/** The active profile's library order, persisted locally; ids alone, never server data. */
export function useLibraryOrder(): { profileId: string | undefined; ids: string[] } {
	const { profile } = useCurrentUser();
	const ids = useStoredPreference(libraryOrderPreference, profile?.id ?? "none");

	return { profileId: profile?.id, ids };
}
