import { describe, expect, test } from "bun:test";
import { estimateRefreshRate, formatFps, mayJudder, parseFrameRate } from "@/pages/player/utils/player-fps";

describe("fps formatting", () => {
	test("rational source rates are formatted with three decimals at most", () => {
		expect(formatFps(parseFrameRate("24000/1001") ?? 0)).toBe("23.976");
		expect(formatFps(24)).toBe("24");
		expect(formatFps(25)).toBe("25");
		expect(formatFps(29.97)).toBe("29.97");
	});
});

describe("judder hint", () => {
	test("23.976 fps on a 60 Hz display may judder", () => {
		expect(mayJudder(parseFrameRate("24000/1001"), 60)).toBe(true);
	});

	test("an exact multiple of the refresh rate does not judder", () => {
		expect(mayJudder(30, 60)).toBe(false);
		expect(mayJudder(60, 60)).toBe(false);
		expect(mayJudder(50, 100)).toBe(false);
	});

	test("no hint without an fps or a known refresh rate", () => {
		expect(mayJudder(undefined, 60)).toBe(false);
		expect(mayJudder(23.976, undefined)).toBe(false);
		expect(mayJudder(null, null)).toBe(false);
	});
});

describe("refresh rate estimation", () => {
	test("16.7 ms frames resolve to 60 Hz", () => {
		expect(estimateRefreshRate(Array.from({ length: 12 }, () => 16.67))).toBe(60);
	});

	test("too few samples stay unknown", () => {
		expect(estimateRefreshRate([16.67, 16.67])).toBeUndefined();
	});
});
