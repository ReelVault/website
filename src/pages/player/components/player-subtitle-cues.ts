import { toReversed } from "@/utils/compat";
import type { SubtitleCue } from "./player-subtitle-parser";

interface CueIndex {
	prefixMaxEnd: Float64Array;
	sortedByStart: boolean;
}

// Built once per cues-array identity and released with it. The parser returns
// a fresh sorted array per selection and nothing mutates it afterwards (the
// React Compiler caches the parse result per selection in PlayerSubtitleOverlay),
// so the identity-keyed index stays valid for every playhead tick.
const cueIndexCache = new WeakMap<readonly SubtitleCue[], CueIndex>();

/**
 * Active cues at `time`, identical to filtering every cue with inclusive
 * ends. Binary-searches the upper bound on startTime (the parser sorts by
 * start), then walks backwards pruning with the prefix-max of endTime: the
 * walk stops only once no earlier cue can still be active, so overlapping
 * cues (a long early cue outliving many short later ones) stay exact.
 * Unsorted input falls back to the plain filter.
 */
export function cuesActiveAt(cues: readonly SubtitleCue[], time: number): SubtitleCue[] {
	let index = cueIndexCache.get(cues);

	if (!index) {
		const prefixMaxEnd = new Float64Array(cues.length);
		let sortedByStart = true;
		let runningMaxEnd = Number.NEGATIVE_INFINITY;

		for (let i = 0; i < cues.length; i++) {
			const cue = cues[i];
			if (!cue) continue;

			const previous = i > 0 ? cues[i - 1] : undefined;
			if (previous && cue.startTime < previous.startTime) sortedByStart = false;
			if (cue.endTime > runningMaxEnd) runningMaxEnd = cue.endTime;
			prefixMaxEnd[i] = runningMaxEnd;
		}

		index = { prefixMaxEnd, sortedByStart };
		cueIndexCache.set(cues, index);
	}

	if (!index.sortedByStart) return cues.filter((cue) => time >= cue.startTime && time <= cue.endTime);

	let lo = 0;
	let hi = cues.length;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		const cue = cues[mid];
		if (!cue) break;

		if (cue.startTime <= time) lo = mid + 1;
		else hi = mid;
	}

	const active: SubtitleCue[] = [];
	for (let i = lo - 1; i >= 0; i--) {
		if ((index.prefixMaxEnd[i] ?? Number.NEGATIVE_INFINITY) < time) break;

		const cue = cues[i];
		if (cue && time >= cue.startTime && time <= cue.endTime) active.push(cue);
	}

	return toReversed(active);
}
