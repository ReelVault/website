export interface SpoilerWatchedState {
	isWatched?: boolean | null;
	status?: string | null;
	completed?: boolean | null;
}

/** Watched facts are whatever the server details/watch-status DTO provides. */
export function isTitleWatched(state: SpoilerWatchedState | null | undefined): boolean {
	return state?.isWatched === true || state?.status === "watched" || state?.completed === true;
}

export function shouldHideSpoiler(spoilerFreeEnabled: boolean, watched: boolean): boolean {
	return spoilerFreeEnabled && !watched;
}
