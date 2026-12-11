import { describe, expect, test } from "bun:test";
import {
	adjustSubtitleDelayMs,
	buildSubtitleDelayRequest,
	clampSubtitleDelayMs,
	formatSubtitleDelaySeconds,
	SUBTITLE_DELAY_MAX_MS,
	SUBTITLE_DELAY_MIN_MS,
} from "@/pages/player/utils/player-subtitle-delay";

describe("subtitle delay payloads", () => {
	test("a file save keeps the file id and clamps the delay to the server range", () => {
		expect(buildSubtitleDelayRequest({ scope: "file", id: "file-1" }, 500)).toEqual({
			scope: "file",
			id: "file-1",
			delayMs: 500,
		});
		expect(buildSubtitleDelayRequest({ scope: "file", id: "file-1" }, 20_000).delayMs).toBe(SUBTITLE_DELAY_MAX_MS);
		expect(buildSubtitleDelayRequest({ scope: "file", id: "file-1" }, -20_000).delayMs).toBe(SUBTITLE_DELAY_MIN_MS);
	});

	test("a series save keeps the metadata id instead of the file id", () => {
		expect(buildSubtitleDelayRequest({ scope: "series", id: "meta-1" }, -1_500)).toEqual({
			scope: "series",
			id: "meta-1",
			delayMs: -1_500,
		});
	});

	test("a reset sends a null delay for either scope", () => {
		expect(buildSubtitleDelayRequest({ scope: "file", id: "file-1" }, null)).toEqual({ scope: "file", id: "file-1", delayMs: null });
		expect(buildSubtitleDelayRequest({ scope: "series", id: "meta-1" }, null)).toEqual({ scope: "series", id: "meta-1", delayMs: null });
	});

	test("stepping by half a second stays inside the saved range", () => {
		expect(adjustSubtitleDelayMs(500, 500)).toBe(1_000);
		expect(adjustSubtitleDelayMs(SUBTITLE_DELAY_MAX_MS, 500)).toBe(SUBTITLE_DELAY_MAX_MS);
		expect(adjustSubtitleDelayMs(SUBTITLE_DELAY_MIN_MS, -500)).toBe(SUBTITLE_DELAY_MIN_MS);
		expect(clampSubtitleDelayMs(250)).toBe(250);
	});

	test("the viewer sees a signed second value and the exact milliseconds", () => {
		expect(formatSubtitleDelaySeconds(500)).toBe("+0.5s");
		expect(formatSubtitleDelaySeconds(-1_500)).toBe("-1.5s");
		expect(formatSubtitleDelaySeconds(0)).toBe("0s");
	});
});
