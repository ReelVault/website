import { describe, expect, test } from "bun:test";

import {
	adjustSubtitleDelayMs,
	buildSubtitleDelayRequest,
	clampSubtitleDelayMs,
	formatSubtitleDelaySeconds,
	type ManualSubtitleOffset,
	manualSubtitleOffsetForDisplay,
	resolveDisplaySubtitleOffsetSeconds,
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

describe("display subtitle offset derivation", () => {
	const noManual: ManualSubtitleOffset = { mediaFileId: "file-1", serverDelayMs: undefined, deltaSeconds: 0 };

	test("shows the server offset as soon as it loads, before any manual nudge exists", () => {
		expect(resolveDisplaySubtitleOffsetSeconds({ mediaFileId: "file-1", serverDelayMs: undefined, manual: noManual })).toBe(0);
		expect(resolveDisplaySubtitleOffsetSeconds({ mediaFileId: "file-1", serverDelayMs: 2_500, manual: noManual })).toBe(2.5);
	});

	test("adds a manual nudge made against the currently saved value", () => {
		const manual = manualSubtitleOffsetForDisplay({ mediaFileId: "file-1", serverDelayMs: 2_000, displaySeconds: 2.5 });

		expect(resolveDisplaySubtitleOffsetSeconds({ mediaFileId: "file-1", serverDelayMs: 2_000, manual })).toBe(2.5);
	});

	test("keeps the manual nudge across a refetch that returns the same saved value", () => {
		const manual = manualSubtitleOffsetForDisplay({ mediaFileId: "file-1", serverDelayMs: 2_000, displaySeconds: 1.5 });

		expect(resolveDisplaySubtitleOffsetSeconds({ mediaFileId: "file-1", serverDelayMs: 2_000, manual })).toBe(1.5);
	});

	test("drops the manual nudge when the saved value changes underneath it", () => {
		const manual = manualSubtitleOffsetForDisplay({ mediaFileId: "file-1", serverDelayMs: 2_000, displaySeconds: 3 });

		expect(resolveDisplaySubtitleOffsetSeconds({ mediaFileId: "file-1", serverDelayMs: -1_000, manual })).toBe(-1);
	});

	test("drops a nudge made before the saved value loaded, and never leaks it to another file", () => {
		const pendingManual = manualSubtitleOffsetForDisplay({ mediaFileId: "file-1", serverDelayMs: undefined, displaySeconds: 0.5 });

		expect(resolveDisplaySubtitleOffsetSeconds({ mediaFileId: "file-1", serverDelayMs: 2_000, manual: pendingManual })).toBe(2);
		expect(resolveDisplaySubtitleOffsetSeconds({ mediaFileId: "file-2", serverDelayMs: 2_000, manual: pendingManual })).toBe(2);
	});

	test("clamps the displayed offset to the saved range", () => {
		const manual = manualSubtitleOffsetForDisplay({ mediaFileId: "file-1", serverDelayMs: 9_500, displaySeconds: 15 });

		expect(resolveDisplaySubtitleOffsetSeconds({ mediaFileId: "file-1", serverDelayMs: 9_500, manual })).toBe(10);
		expect(manualSubtitleOffsetForDisplay({ mediaFileId: "file-1", serverDelayMs: 0, displaySeconds: -15 }).deltaSeconds).toBe(-10);
	});
});
