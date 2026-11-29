export interface SubtitleMuteState {
	/** Selection to put back when the viewer unmutes. */
	restoreId: string | undefined;
	/** The viewer chose a track (or off) while muted — that choice wins on unmute. */
	explicitChoice: boolean;
}

export const INITIAL_SUBTITLE_MUTE_STATE: SubtitleMuteState = { restoreId: undefined, explicitChoice: false };

/** Muting enables a track only when subtitles were off and a track exists; unmuting restores unless overridden. */
export function subtitleSelectionOnMute({
	wasMuted,
	muted,
	currentId,
	trackIds,
	state,
}: {
	wasMuted: boolean;
	muted: boolean;
	currentId: string | undefined;
	trackIds: readonly string[];
	state: SubtitleMuteState;
}): { id: string | undefined; state: SubtitleMuteState } {
	if (muted === wasMuted) return { id: currentId, state };

	if (muted) {
		return { id: currentId ?? trackIds[0], state: { restoreId: currentId, explicitChoice: false } };
	}

	return { id: state.explicitChoice ? currentId : state.restoreId, state: INITIAL_SUBTITLE_MUTE_STATE };
}
