import { useSyncExternalStore } from "react";

import { DEFAULT_PROFILE_ACCENT, getProfileAccent, type ProfileAccent, subscribeProfileAccent } from "@/utils/profile-accent";

export function useProfileAccent(profileId: string | undefined): ProfileAccent {
	return useSyncExternalStore(
		subscribeProfileAccent,
		() => getProfileAccent(profileId),
		() => DEFAULT_PROFILE_ACCENT,
	);
}
