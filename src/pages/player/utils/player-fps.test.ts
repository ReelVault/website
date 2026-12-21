import { describe, expect, test } from "bun:test";

import { FALLBACK_FRAME_FPS, formatFps, frameStepTarget, parseFrameRate } from "@/pages/player/utils/player-fps";

describe("fps formatting", () => {
	test("rational source rates are formatted with three decimals at most", () => {
		expect(formatFps(parseFrameRate("24000/1001") ?? 0)).toBe("23.976");
		expect(formatFps(24)).toBe("24");
		expect(formatFps(25)).toBe("25");
		expect(formatFps(29.97)).toBe("29.97");
	});
});

describe("player-frame-step", () => {
	describe("frame step", () => {
		test("one frame forward and back uses the media fps when known", () => {
			expect(frameStepTarget(10, 1, true, 30)).toBeCloseTo(10 + 1 / 30, 10);
			expect(frameStepTarget(10, -1, true, 30)).toBeCloseTo(10 - 1 / 30, 10);
		});

		test("the fallback is one twenty-fourth of a second", () => {
			expect(FALLBACK_FRAME_FPS).toBe(24);
			expect(frameStepTarget(10, 1, true, undefined)).toBeCloseTo(10 + 1 / 24, 10);
			expect(frameStepTarget(10, 1, true, null)).toBeCloseTo(10 + 1 / 24, 10);
		});

		test("a playing video never frame-steps", () => {
			expect(frameStepTarget(10, 1, false, 30)).toBeUndefined();
			expect(frameStepTarget(10, -1, false, undefined)).toBeUndefined();
		});

		test("a frame step never goes before the start", () => {
			expect(frameStepTarget(0, -1, true, 24)).toBe(0);
		});
	});

	describe("frame rate parsing", () => {
		test("ffprobe rationals become decimal fps", () => {
			expect(parseFrameRate("24000/1001")).toBeCloseTo(23.976, 3);
			expect(parseFrameRate("24/1")).toBe(24);
		});

		test("missing and malformed rates are unknown", () => {
			expect(parseFrameRate(null)).toBeUndefined();
			expect(parseFrameRate("0/0")).toBeUndefined();
			expect(parseFrameRate("not-a-rate")).toBeUndefined();
		});
	});
});
