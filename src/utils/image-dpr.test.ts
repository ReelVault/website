import { describe, expect, test } from "bun:test";

import { getDevicePixelRatio, imageWidthForDisplay, imageWidthForDpr, snapImageQuality, snapImageWidth } from "@/utils/image-dpr";

describe("image DPR and quality limits", () => {
	test("multiplies CSS width by DPR with literal values", () => {
		expect(imageWidthForDpr(500, 2, 1500)).toBe(1000);
		expect(imageWidthForDpr(640, 1.5, 1500)).toBe(960);
		expect(imageWidthForDpr(400, 3, 1920)).toBe(1200);
	});

	test("caps the DPR-scaled width", () => {
		expect(imageWidthForDpr(800, 3, 1200)).toBe(1200);
		expect(imageWidthForDisplay(800, 2, 1000)).toBe(1000);
		expect(imageWidthForDisplay(600, 2, 1000)).toBe(1000);
	});

	test("snaps widths to the server-supported list and never exceeds the cap", () => {
		expect(snapImageWidth(700, 1000)).toBe(750);
		expect(snapImageWidth(1100, 1200)).toBe(1200);
		expect(snapImageWidth(1600, 1500)).toBe(1500);
		expect(snapImageWidth(32, 750)).toBe(32);
	});

	test("snaps quality to a supported value no higher than the cap", () => {
		expect(snapImageQuality(45)).toBe(45);
		expect(snapImageQuality(70)).toBe(75);
		expect(snapImageQuality(120)).toBe(85);
	});

	test("unknown or absurd device ratios fall back to one", () => {
		expect(getDevicePixelRatio()).toBeGreaterThanOrEqual(1);
		expect(imageWidthForDpr(500, 0, 1500)).toBe(500);
		expect(imageWidthForDpr(500, Number.NaN, 1500)).toBe(500);
		expect(imageWidthForDpr(500, 4, 1500)).toBe(1500);
	});
});
