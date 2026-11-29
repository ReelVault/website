import { useSyncExternalStore } from "react";
import { DEFAULT_SEEK_STEP, getStoredSeekStep, type SeekStep, subscribeSeekStep } from "../utils/player-preferences.storage";

/** Local player preferences live outside React state: every consumer sees a change immediately. */
export function useSeekStep(): SeekStep {
	return useSyncExternalStore(subscribeSeekStep, getStoredSeekStep, () => DEFAULT_SEEK_STEP);
}
