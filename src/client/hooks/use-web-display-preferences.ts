import { useSyncExternalStore } from "react";
import { getBackdropBlur, getImageWidthLimit, subscribeWebDisplayPreferences } from "@/utils/web-display-preferences";

/** Local display preferences are shared through the same storage-backed store. */
export function useBackdropBlur(): boolean {
	return useSyncExternalStore(subscribeWebDisplayPreferences, getBackdropBlur, () => false);
}

export function useImageWidthLimit(): number {
	return useSyncExternalStore(subscribeWebDisplayPreferences, getImageWidthLimit, getImageWidthLimit);
}
