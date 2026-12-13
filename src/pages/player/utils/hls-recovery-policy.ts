/** Playback must advance at least this far past an error position for its attempt counters to reset. */
export const RECOVERY_PROGRESS_SECONDS = 5;

export type HlsRecoveryAction = "startLoad" | "recover" | "swapAndRecover" | "reconnect";

/**
 * Bounded fatal-error recovery state shared by the HLS error handler (which
 * plans against it) and the `timeupdate` handler (which resets it only
 * after real progress). Positions are `video.currentTime` at the error.
 */
export interface HlsRecoveryState {
	networkAttempts: number;
	mediaAttempts: number;
	networkErrorPosition: number | null;
	mediaErrorPosition: number | null;
}

export function createHlsRecoveryState(): HlsRecoveryState {
	return { networkAttempts: 0, mediaAttempts: 0, networkErrorPosition: null, mediaErrorPosition: null };
}

/**
 * The hls.js-documented escalation, bounded: a fatal network error first
 * retries loading (`startLoad`) and only reconnects the session when that
 * did not help; a fatal media error recovers in place, then swaps the audio
 * codec and recovers again, and only then reconnects. Any fatal error arms
 * its progress anchor at the error position — including the reconnect
 * decision, so progress in the fresh session resets the counters again.
 */
export function planHlsRecovery(
	kind: "network" | "media",
	state: HlsRecoveryState,
	position: number,
): { action: HlsRecoveryAction; state: HlsRecoveryState } {
	if (kind === "network") {
		return state.networkAttempts < 1
			? { action: "startLoad", state: { ...state, networkAttempts: state.networkAttempts + 1, networkErrorPosition: position } }
			: { action: "reconnect", state: { ...state, networkErrorPosition: position } };
	}

	if (state.mediaAttempts < 1) {
		return { action: "recover", state: { ...state, mediaAttempts: state.mediaAttempts + 1, mediaErrorPosition: position } };
	}

	if (state.mediaAttempts < 2) {
		return { action: "swapAndRecover", state: { ...state, mediaAttempts: state.mediaAttempts + 1, mediaErrorPosition: position } };
	}

	return { action: "reconnect", state: { ...state, mediaErrorPosition: position } };
}

/** Whether playback has measurably advanced past an error anchor. */
export function hasRecoveryProgress(anchor: number | null, position: number): boolean {
	return anchor !== null && position >= anchor + RECOVERY_PROGRESS_SECONDS;
}

/**
 * Resets each error kind's counter once playback has advanced at least
 * `RECOVERY_PROGRESS_SECONDS` past its anchor. A decode-error loop with a
 * stray `timeupdate` between errors therefore still escalates instead of
 * resetting the counters in flight. Returns the same state when nothing
 * reset, so callers can assign unconditionally.
 */
export function applyRecoveryProgress(state: HlsRecoveryState, position: number): HlsRecoveryState {
	const networkReset = hasRecoveryProgress(state.networkErrorPosition, position);
	const mediaReset = hasRecoveryProgress(state.mediaErrorPosition, position);
	if (!(networkReset || mediaReset)) return state;

	return {
		networkAttempts: networkReset ? 0 : state.networkAttempts,
		mediaAttempts: mediaReset ? 0 : state.mediaAttempts,
		networkErrorPosition: networkReset ? null : state.networkErrorPosition,
		mediaErrorPosition: mediaReset ? null : state.mediaErrorPosition,
	};
}
