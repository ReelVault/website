import { describe, expect, test } from "bun:test";

import { cuesActiveAt } from "@/pages/player/components/player-subtitle-cues";
import { parseSubtitles, type SubtitleCue } from "@/pages/player/components/player-subtitle-parser";

/** The pre-optimization implementation, kept as the oracle. */
function expectedActiveAt(cues: readonly SubtitleCue[], time: number): SubtitleCue[] {
	return cues.filter((cue) => time >= cue.startTime && time <= cue.endTime);
}

function makeCue(id: string, startTime: number, endTime: number): SubtitleCue {
	return {
		id,
		startTime,
		endTime,
		html: id,
		vAlign: "bottom",
		hAlign: "center",
		dir: "auto",
		fontClass: undefined,
	};
}

function ids(cues: readonly SubtitleCue[]): string {
	return cues.map((active) => active.id).join(",");
}

/** Returns one entry per disagreeing time; empty means the corpus matched exactly. */
function mismatches(cues: readonly SubtitleCue[], times: readonly number[]): string[] {
	const found: string[] = [];

	for (const time of times) {
		const actual = cuesActiveAt(cues, time);
		const expected = expectedActiveAt(cues, time);
		const sameReferences = actual.length === expected.length && actual.every((active, index) => active === expected[index]);

		if (!sameReferences) found.push(`t=${time}: expected=[${ids(expected)}] actual=[${ids(actual)}]`);
	}

	return found;
}

function sweepTimes(from: number, to: number, step: number): number[] {
	const times: number[] = [];
	const steps = Math.round((to - from) / step);

	for (let i = 0; i <= steps; i++) times.push(from + i * step);

	return times;
}

function boundaryTimes(cues: readonly SubtitleCue[]): number[] {
	const times: number[] = [];

	for (const active of cues) {
		times.push(
			active.startTime - 1e-9,
			active.startTime,
			active.startTime + 1e-9,
			(active.startTime + active.endTime) / 2,
			active.endTime - 1e-9,
			active.endTime,
			active.endTime + 1e-9,
		);
	}

	return times;
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}

function vttTimestamp(totalSeconds: number): string {
	const milliseconds = Math.round(totalSeconds * 1000);
	const seconds = Math.floor(milliseconds / 1000);

	return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}.${String(milliseconds % 1000).padStart(3, "0")}`;
}

function realisticCues(count: number): SubtitleCue[] {
	const blocks: string[] = ["WEBVTT"];

	for (let i = 0; i < count; i++) {
		const start = i * 4.8;
		blocks.push("", `${vttTimestamp(start)} --> ${vttTimestamp(start + 2.8)}`, `Cue ${i}`);
	}

	return parseSubtitles(blocks.join("\n"));
}

describe("cuesActiveAt equality corpus", () => {
	test("matches the filter at every 0.1s step and every cue boundary (parsed realistic fixture)", () => {
		const cues = realisticCues(300);
		const runtime = cues[cues.length - 1]?.endTime ?? 0;

		expect(mismatches(cues, sweepTimes(0, runtime, 0.1))).toEqual([]);
		expect(mismatches(cues, boundaryTimes(cues))).toEqual([]);
		expect(
			mismatches(cues, [-1, 0, runtime, runtime + 1e-9, 1e12, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NaN]),
		).toEqual([]);
	});

	test("matches the filter at the boundaries of a 1,500-cue parsed fixture", () => {
		const cues = realisticCues(1500);
		const sampled = cues.filter((_, index) => index % 37 === 0);
		const times = [...boundaryTimes(sampled), cues[0]?.startTime ?? 0, cues[cues.length - 1]?.endTime ?? 0];

		expect(mismatches(cues, times)).toEqual([]);
	});

	test("matches the filter for overlapping cues, including a long first cue", () => {
		const overlapping = [makeCue("a", 0, 10), makeCue("b", 2, 4), makeCue("c", 3, 12), makeCue("d", 11, 13)];

		expect(mismatches(overlapping, [...sweepTimes(0, 13, 0.1), ...boundaryTimes(overlapping)])).toEqual([]);

		// Kills the naive "walk backwards until the first expired cue" search:
		// the long cue is still active at t=999 after 100 short expired ones.
		const longFirst = [makeCue("long", 0, 1000)];

		for (let i = 0; i < 100; i++) longFirst.push(makeCue(`s${i}`, 10 + i * 9, 12 + i * 9));

		expect(mismatches(longFirst, [...sweepTimes(0, 1010, 0.5), ...boundaryTimes(longFirst)])).toEqual([]);
	});

	test("matches the filter for zero-length, duplicate, equal-start, infinite-end, and negative-time cues", () => {
		const cases: SubtitleCue[][] = [
			[],
			[makeCue("single", 10, 20)],
			[makeCue("before", 0, 3), makeCue("zero", 5, 5), makeCue("normal", 5, 8)],
			[makeCue("a", 5, 6), makeCue("b", 5, 9), makeCue("c", 5, 5)],
			[makeCue("a", 2, 4), makeCue("b", 2, 4), makeCue("c", 2, 4)],
			[makeCue("inf", 0, Number.POSITIVE_INFINITY), makeCue("b", 5, 6)],
			[makeCue("a", -10, -5), makeCue("b", -6, 0)],
		];

		for (const cues of cases) {
			const times = [...sweepTimes(-11, 21, 0.1), ...boundaryTimes(cues), 999, 1000, Number.POSITIVE_INFINITY, Number.NaN];

			expect(mismatches(cues, times)).toEqual([]);
		}
	});

	test("matches the filter for unsorted input (outside the parser contract)", () => {
		const unsorted = [makeCue("a", 10, 20), makeCue("b", 0, 5), makeCue("c", 5, 15), makeCue("d", 30, 31)];
		const reversed = [makeCue("a", 30, 31), makeCue("b", 10, 20), makeCue("c", 0, 5)];

		expect(mismatches(unsorted, [...sweepTimes(0, 31, 0.1), ...boundaryTimes(unsorted)])).toEqual([]);
		expect(mismatches(reversed, [...sweepTimes(0, 31, 0.1), ...boundaryTimes(reversed)])).toEqual([]);
	});
});
