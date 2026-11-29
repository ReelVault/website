import type { MediaMarker } from "@reelvault/sdk";

/** The recap marker of the loaded media file, when the playback view carries one. */
export function findRecapMarker(markers: readonly MediaMarker[], mediaFileId: string): MediaMarker | undefined {
	return markers.find((marker) => marker.type === "recap" && marker.mediaFileId === mediaFileId);
}

export interface AutoSkipDecision {
	marker: MediaMarker;
	autoSkipIntro?: boolean;
	autoSkipCredits?: boolean;
	autoSkipRecap?: boolean;
	/** A marker already handled in this visit stays untouched — replay uses this for its one-shot override. */
	lastAutoSkippedMarkerId: string | null;
}

/** Single auto-skip decision for marker entry; a replay suppresses it by marking the recap as already handled. */
export function shouldAutoSkipMarker({
	marker,
	autoSkipIntro,
	autoSkipCredits,
	autoSkipRecap,
	lastAutoSkippedMarkerId,
}: AutoSkipDecision): boolean {
	if (lastAutoSkippedMarkerId === marker.id) return false;
	if (marker.type === "intro") return Boolean(autoSkipIntro);
	if (marker.type === "credits") return Boolean(autoSkipCredits);
	if (marker.type === "recap") return Boolean(autoSkipRecap);

	return false;
}
