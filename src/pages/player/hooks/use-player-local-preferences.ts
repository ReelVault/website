import { useSyncExternalStore } from "react";
import {
	type AspectMode,
	DEFAULT_ASPECT_MODE,
	DEFAULT_SEEK_STEP,
	getStoredAspectMode,
	getStoredSeekStep,
	type SeekStep,
	subscribeAspectMode,
	subscribeSeekStep,
} from "../utils/player-preferences.storage";

/** Local player preferences live outside React state: every consumer sees a change immediately. */
export function useSeekStep(): SeekStep {
	return useSyncExternalStore(subscribeSeekStep, getStoredSeekStep, () => DEFAULT_SEEK_STEP);
}

export function useAspectMode(): AspectMode {
	return useSyncExternalStore(subscribeAspectMode, getStoredAspectMode, () => DEFAULT_ASPECT_MODE);
}
