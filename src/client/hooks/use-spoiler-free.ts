import { useSyncExternalStore } from "react";
import { getSpoilerFree, subscribeSpoilerFree } from "@/utils/spoiler-free-preferences";
import { useCurrentUser } from "./use-current-profile";

/** The active profile's spoiler-free choice. */
export function useSpoilerFree(): boolean {
	const { profile } = useCurrentUser();
	const profileId = profile?.id ?? "none";

	return useSyncExternalStore(
		subscribeSpoilerFree,
		() => getSpoilerFree(profileId),
		() => false,
	);
}
