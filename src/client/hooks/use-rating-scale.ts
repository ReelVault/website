import { useSyncExternalStore } from "react";
import { DEFAULT_RATING_SCALE, getRatingScale, subscribeRatingScale } from "@/utils/rating-scale";
import { useCurrentUser } from "./use-current-profile";

/** The active profile's display scale for user ratings (like / 5 / 10). */
export function useRatingScale() {
	const { profile } = useCurrentUser();
	const profileId = profile?.id ?? "none";

	return useSyncExternalStore(
		subscribeRatingScale,
		() => getRatingScale(profileId),
		() => DEFAULT_RATING_SCALE,
	);
}
