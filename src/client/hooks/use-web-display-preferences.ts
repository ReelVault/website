import { useStoredPreference } from "@/utils/storage-preferences";
import { backdropBlurPreference, imageWidthLimitPreference } from "@/utils/web-display-preferences";

/** Local display preferences are shared through the same storage-backed store. */
export function useBackdropBlur(): boolean {
	return useStoredPreference(backdropBlurPreference);
}

export function useImageWidthLimit(): number {
	return useStoredPreference(imageWidthLimitPreference);
}
