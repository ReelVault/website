import { describe, expect, test } from "bun:test";
import { formatFps, parseFrameRate } from "@/pages/player/utils/player-fps";

describe("fps formatting", () => {
	test("rational source rates are formatted with three decimals at most", () => {
		expect(formatFps(parseFrameRate("24000/1001") ?? 0)).toBe("23.976");
		expect(formatFps(24)).toBe("24");
		expect(formatFps(25)).toBe("25");
		expect(formatFps(29.97)).toBe("29.97");
	});
});
