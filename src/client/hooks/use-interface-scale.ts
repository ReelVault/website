import { useSyncExternalStore } from "react";

import { DEFAULT_UI_SCALE, getUiScale, subscribeUiScale, type UiScale } from "@/utils/interface-scale";

/** Local, per-profile interface scale; the active profile comes from the viewer provider. */
export function useUiScale(profileId: string | undefined): UiScale {
	return useSyncExternalStore(
		subscribeUiScale,
		() => getUiScale(profileId),
		() => DEFAULT_UI_SCALE,
	);
}
