import { formatTime } from "./player-utils";

export type TimeLabelSlot = "elapsed" | "remaining" | "total" | "end";

export interface TimeLabels {
	elapsed: boolean;
	remaining: boolean;
	total: boolean;
	end: boolean;
}

export interface TimeLabelSegment {
	slot: TimeLabelSlot;
	text: string;
}

export const TIME_LABEL_SLOTS: readonly TimeLabelSlot[] = ["elapsed", "remaining", "total", "end"];

export const DEFAULT_TIME_LABELS: TimeLabels = { elapsed: true, remaining: false, total: true, end: true };

/** Left-to-right order is fixed; the preference only decides which slots appear. */
export function timeLabelSegments(labels: TimeLabels, displayedTime: number, duration: number, finishTime: string): TimeLabelSegment[] {
	const segments: TimeLabelSegment[] = [];
	if (labels.elapsed) segments.push({ slot: "elapsed", text: formatTime(displayedTime, duration) });
	if (labels.remaining) segments.push({ slot: "remaining", text: formatTime(Math.max(0, duration - displayedTime), duration) });
	if (labels.total) segments.push({ slot: "total", text: formatTime(duration, duration) });
	if (labels.end) segments.push({ slot: "end", text: finishTime });

	return segments;
}
