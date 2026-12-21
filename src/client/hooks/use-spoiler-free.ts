import { spoilerFreePreference } from "@/utils/spoiler-free-preferences";
import { useStoredPreference } from "@/utils/storage-preferences";

import { useCurrentUser } from "./use-current-profile";

/** The active profile's spoiler-free choice. */
export function useSpoilerFree(): boolean {
	const { profile } = useCurrentUser();

	return useStoredPreference(spoilerFreePreference, profile?.id ?? "none");
}
