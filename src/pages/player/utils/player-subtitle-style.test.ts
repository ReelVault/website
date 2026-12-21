import { describe, expect, it } from "bun:test";

import { snapSubtitleScale } from "@/pages/player/utils/player-preferences.storage";
import {
	SUBTITLE_FONT_CLASSES,
	SUBTITLE_OUTLINE_CLASSES,
	subtitleFontSize,
	subtitleOverlayStyle,
} from "@/pages/player/utils/player-subtitle-style";

describe("subtitle style tokens", () => {
	it("maps each font and outline choice to its CSS token class", () => {
		expect(SUBTITLE_FONT_CLASSES).toEqual({ sans: "font-sans", heading: "font-heading", mono: "font-mono" });
		expect(SUBTITLE_OUTLINE_CLASSES).toEqual({ on: "subtitle-outline-on", off: "subtitle-outline-off" });
	});

	it("sizes cues as a percentage of the video-height container", () => {
		expect(subtitleFontSize("normal")).toBe("calc(3.8cqh * var(--rv-subtitle-size-scale, 1))");
		expect(subtitleFontSize("extra-large")).toBe("calc(5.4cqh * var(--rv-subtitle-size-scale, 1))");
	});

	it("exposes the scale as a CSS variable on the overlay", () => {
		expect(subtitleOverlayStyle(125)).toEqual({ containerType: "size", "--rv-subtitle-size-scale": 1.25 });
		expect(subtitleOverlayStyle(80)["--rv-subtitle-size-scale"]).toBe(0.8);
	});
});

describe("subtitle scale percent math", () => {
	it("snaps to whole tens and clamps to 80–150%", () => {
		expect(snapSubtitleScale(118)).toBe(120);
		expect(snapSubtitleScale(104)).toBe(100);
		expect(snapSubtitleScale(160)).toBe(150);
		expect(snapSubtitleScale(70)).toBe(80);
		expect(snapSubtitleScale(Number.NaN)).toBe(100);
	});
});
